import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import type { QueryCheck, QueryDiagnostic } from "../api/queries";
import { kindList } from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { renderWithProviders, screen, waitFor, within } from "../test/render";
import QueryBar from "./QueryBar";

vi.mock("./QueryEditor", () => import("../test/queryEditorStub"));

const unknown = (subject: string): QueryDiagnostic => ({
  code: "UNKNOWN_LABEL",
  subject,
  message: "the server's English",
  line: 1,
  column: 8,
  endLine: 1,
  endColumn: 11,
});

const clean: QueryCheck = { diagnostics: [], absence: false, measures: [] };
const faulty = (subject: string): QueryCheck => ({ ...clean, diagnostics: [unknown(subject)] });

function stub(check: (query: string) => Response | Promise<Response>, kinds = kindList) {
  const api = mockFetch([
    { match: "/api/v1/kinds", respond: () => jsonResponse(200, kinds) },
    {
      method: "POST",
      match: "/api/v1/query/check",
      respond: (_url, init) => check((JSON.parse(String(init?.body)) as { query: string }).query),
    },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

type Given = Partial<Pick<Parameters<typeof QueryBar>[0], "onRun" | "onClear" | "waiting" | "applied" | "focusRequest" | "other">> & {
  start?: string;
};

function Bar({ start = "", onRun = vi.fn(), onClear = vi.fn(), waiting = false, applied = false, ...rest }: Given) {
  const [draft, setDraft] = useState(start);
  return (
    <QueryBar
      draft={draft}
      onDraft={setDraft}
      onRun={onRun}
      onClear={onClear}
      waiting={waiting}
      applied={applied}
      {...rest}
    />
  );
}

const editor = () => screen.findByRole("textbox", { name: "Query" });
const findings = () => screen.queryByRole("list", { name: "What is wrong with the query" });

describe("QueryBar", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  test("says that a query reads the whole history, only while a period is chosen", async () => {
    stub(() => jsonResponse(200, clean));
    const { unmount } = renderWithProviders(<Bar />);
    await editor();
    expect(screen.queryByText(/A query reads the whole history/)).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<Bar />, { route: "/?last=30d" });
    await editor();
    expect(screen.getByText(/A query reads the whole history/)).toBeInTheDocument();
  });

  test("says what is wrong, in its own words, where it is announced and in the editor", async () => {
    stub(() => jsonResponse(200, faulty("a\u200Bb")));
    renderWithProviders(<Bar start="MATCH (a:ab) RETURN a" />);
    await editor();
    const list = await screen.findByRole("list", { name: "What is wrong with the query" });
    // What cannot be seen in the query's word is written out.
    expect(list).toHaveTextContent("Line 1, column 8: There is no label a\\u200Bb.");
    expect(list.closest("[role=status]")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Marks" })).toHaveTextContent("There is no label a\\u200Bb.");
    expect(screen.queryByText(/server's English/)).not.toBeInTheDocument();
  });

  test("checks 300 ms after the last key, and an older answer does not overwrite a newer one", async () => {
    let answerFirst: (response: Response) => void = () => {};
    const api = stub((query) =>
      query === "x"
        ? new Promise<Response>((resolve) => {
            answerFirst = resolve;
          })
        : jsonResponse(200, faulty("newer")),
    );
    renderWithProviders(<Bar />);
    const checks = () => api.mock.calls.filter(([url]) => url.endsWith("/query/check")).length;
    await userEvent.type(await editor(), "x");
    expect(checks()).toBe(0);
    await waitFor(() => expect(checks()).toBe(1));
    await userEvent.type(await editor(), "y");
    await waitFor(() => expect(findings()).toHaveTextContent("newer"));
    answerFirst(jsonResponse(200, faulty("older")));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(findings()).toHaveTextContent("newer");
    await userEvent.clear(await editor());
    await waitFor(() => expect(findings()).not.toBeInTheDocument());
  });

  test("says that a check could not be made", async () => {
    stub(() => jsonResponse(500, { title: "Server error", status: 500 }));
    renderWithProviders(<Bar start="MATCH (a) RETURN a" />);
    expect(await screen.findByText(/could not be checked/)).toBeInTheDocument();
  });

  test("runs by button and by Mod+Enter, clears, and offers no clearing of nothing", async () => {
    stub(() => jsonResponse(200, clean));
    const onRun = vi.fn();
    const onClear = vi.fn();
    renderWithProviders(<Bar onRun={onRun} onClear={onClear} />);
    expect(screen.getByRole("button", { name: "Clear" })).toBeDisabled();
    // A blank text may be run: that takes the applied query away.
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    await userEvent.type(await editor(), "M{Control>}{Enter}{/Control}");
    expect(onRun).toHaveBeenCalledTimes(2);
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  test("does not run while query time is waited for, nor a text that no query can hold", async () => {
    stub(() => jsonResponse(200, clean));
    const onRun = vi.fn();
    const { unmount } = renderWithProviders(<Bar start="MATCH (a) RETURN a" onRun={onRun} waiting />);
    expect(screen.getByRole("button", { name: "Run" })).toBeDisabled();
    await userEvent.type(await editor(), "{Control>}{Enter}{/Control}");
    unmount();
    renderWithProviders(<Bar start={"a".repeat(2001)} onRun={onRun} />);
    expect(screen.getByRole("button", { name: "Run" })).toBeDisabled();
    expect(onRun).not.toHaveBeenCalled();
  });

  test("puts an example into the editor, and offers the one for Kotlin only where its kind is", async () => {
    stub(() => jsonResponse(200, clean));
    const first = renderWithProviders(<Bar />);
    await editor();
    await userEvent.click(screen.getByRole("button", { name: "Examples" }));
    const menu = await screen.findByRole("menu");
    await waitFor(() => expect(within(menu).getAllByRole("menuitem")).toHaveLength(5));
    await userEvent.click(within(menu).getByRole("menuitem", { name: /constructors left out/ }));
    expect(await editor()).toHaveValue("MATCH (f:kotlin.function) WHERE NOT EXISTS { (f)<-[:calls]-() } RETURN f");
    first.unmount();

    stub(() => jsonResponse(200, clean), { elementKinds: [], dependencyKinds: [] });
    renderWithProviders(<Bar />);
    await userEvent.click(screen.getByRole("button", { name: "Examples" }));
    expect(await screen.findAllByRole("menuitem")).toHaveLength(4);
  });

  const choose = async (name: RegExp) => {
    await userEvent.click(screen.getByRole("button", { name: "Examples" }));
    await userEvent.click(await screen.findByRole("menuitem", { name }));
  };

  test("takes the reader to the part of an example that is theirs to name, each time it is chosen", async () => {
    stub(() => jsonResponse(200, clean));
    renderWithProviders(<Bar />);
    const box = (await editor()) as HTMLTextAreaElement;
    const picked = () => box.value.slice(box.selectionStart, box.selectionEnd);
    await choose(/up to three steps/);
    await waitFor(() => expect(box).toHaveFocus());
    expect(picked()).toBe("TypeName");
    await userEvent.keyboard("Order");
    expect(box.value).toContain("name: 'Order'");

    await choose(/up to three steps/);
    await waitFor(() => expect(picked()).toBe("TypeName"));
    expect(box).toHaveFocus();
    // An example with nothing to name leaves the focus with the menu's button.
    await choose(/both ways/);
    await waitFor(() => expect(screen.getByRole("button", { name: "Examples" })).toHaveFocus());
  });

  test("takes the focus as it appears where it is to, and links the other page where there is a query", async () => {
    stub(() => jsonResponse(200, clean));
    const other = { to: "/repositories/3/graph#query=x", words: "query.showGraph" } as const;
    renderWithProviders(<Bar focusRequest={{}} other={other} />);
    await waitFor(async () => expect(await editor()).toHaveFocus());
    expect(screen.getByRole("link", { name: "Show in the graph" })).toHaveAttribute("href", other.to);
  });
});

import { beforeEach, describe, expect, test, vi } from "vitest";
import { startCompletion } from "@codemirror/autocomplete";
import { EditorView } from "@codemirror/view";
import { fireEvent } from "@testing-library/react";
import i18n from "../i18n";
import { act, renderWithProviders, screen, waitFor } from "../test/render";
import QueryEditor from "./QueryEditor";

// CodeMirror measures through `document.createRange` and a `ResizeObserver`, neither of which happy-dom has; the
// browser journeys drive the editor as it is drawn.
beforeEach(() => {
  class StubRange {
    setStart() {}
    setEnd() {}
    getBoundingClientRect() {
      return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
    }
    getClientRects() {
      return [] as unknown as DOMRectList;
    }
  }
  document.createRange = () => new StubRange() as unknown as Range;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

const vocabulary = { elementKinds: [], dependencyKinds: [] };

function editor(props: Partial<Parameters<typeof QueryEditor>[0]> = {}) {
  const all = {
    value: "MATCH (a)",
    onChange: vi.fn(),
    onRun: vi.fn(),
    markers: [],
    vocabulary,
    describedBy: "how",
    ...props,
  };
  return { all, ...renderWithProviders(<QueryEditor {...all} />) };
}

const box = () => screen.getByRole("textbox", { name: "Query" });
const key = (name: string, more: KeyboardEventInit = {}) =>
  new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...more });

describe("QueryEditor", () => {
  test("shows the text, named and described", () => {
    editor();
    expect(box()).toHaveTextContent("MATCH (a)");
    expect(box()).toHaveAttribute("aria-describedby", "how");
    expect(box()).toHaveAttribute("aria-multiline", "true");
  });

  test("reports what is typed into it", async () => {
    const { all } = editor({ value: "a" });
    // happy-dom does not type into editable content; CodeMirror reads a change of its DOM as it would a browser's.
    (box().querySelector(".cm-line span, .cm-line") as HTMLElement).firstChild!.textContent = "ax";
    await waitFor(() => expect(all.onChange).toHaveBeenCalledWith("ax"));
  });

  test("offers the labels and the kinds it was given where a label is written", async () => {
    editor({
      value: "MATCH (a:",
      vocabulary: { elementKinds: [{ kind: "kotlin.class", label: "class" }], dependencyKinds: [] },
    });
    const view = EditorView.findFromDOM(box())!;
    act(() => {
      view.dispatch({ selection: { anchor: view.state.doc.length } });
      startCompletion(view);
    });
    expect(await screen.findByRole("option", { name: /kotlin\.class/ })).toBeInTheDocument();
  });

  test("runs on Mod+Enter, and leaves Tab to the page", () => {
    const { all } = editor();
    // "Mod" is Ctrl where the platform is not a Mac's, as happy-dom's is not.
    fireEvent(box(), key("Enter", { ctrlKey: true }));
    expect(all.onRun).toHaveBeenCalledTimes(1);
    expect(all.onChange).not.toHaveBeenCalled();
    fireEvent(box(), key("Escape"));
    // Not taken by the editor, so the focus moves on.
    expect(fireEvent(box(), key("Tab"))).toBe(true);
  });

  test("takes a text from outside, and marks what is wrong with it", async () => {
    const { rerender, all, unmount } = editor();
    rerender(<QueryEditor {...all} value="MATCH (b:srv)" />);
    expect(box()).toHaveTextContent("MATCH (b:srv)");
    const marker = { line: 1, column: 10, endLine: 1, endColumn: 13, message: "There is no label srv." };
    rerender(<QueryEditor {...all} value="MATCH (b:srv)" markers={[marker]} />);
    await waitFor(() => expect(box().querySelector(".cm-lintRange-error")).toHaveTextContent("srv"));
    unmount();
  });

  test("takes the focus on request, with the part asked for selected", async () => {
    const { rerender, all } = editor({ value: "" });
    const text = "MATCH (t:type {name: 'TypeName'}) RETURN t";
    rerender(<QueryEditor {...all} value={text} focus={{ part: "TypeName" }} />);
    expect(box()).toHaveFocus();
    await waitFor(() => expect(window.getSelection()?.toString()).toBe("TypeName"));
    rerender(<QueryEditor {...all} value={text} focus={{ part: "NotThere" }} />);
    expect(box()).toHaveFocus();
  });

  test("follows the language", async () => {
    editor({ value: "" });
    expect(screen.getByText("Type a query, or pick an example")).toBeInTheDocument();
    await act(() => i18n.changeLanguage("pl"));
    expect(screen.getByRole("textbox", { name: "Zapytanie" })).toBeInTheDocument();
    expect(screen.getByText("Wpisz zapytanie albo wybierz przykład")).toBeInTheDocument();
  });
});

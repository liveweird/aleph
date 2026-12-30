import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "../test/render";
import PagedList from "./PagedList";

interface Page {
  items: string[];
  total: number;
  note: string;
}

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const list = (queries: QueryClient, part: string, load: (page: number) => Promise<Page>) => (
  <MantineProvider env="test">
    <QueryClientProvider client={queries}>
      <PagedList<string, Page>
        label="Things"
        queryKey={["things", part]}
        load={load}
        header={(page) => <p>header {page?.note ?? "without a page"}</p>}
        emptyLabel={(page) => `nothing, ${page.note}`}
        itemKey={(item) => item}
      >
        {(item) => item}
      </PagedList>
    </QueryClientProvider>
  </MantineProvider>
);

describe("PagedList", () => {
  test("keeps its header while it loads, over a list and over nothing", async () => {
    let answer: (page: Page) => void = () => {};
    const load = () => new Promise<Page>((resolve) => (answer = resolve));
    const queries = client();
    const { rerender } = render(list(queries, "a", load));
    const header = screen.getByText("header without a page");

    await act(async () => answer({ items: ["one"], total: 1, note: "read" }));
    expect(await screen.findByText("one")).toBeInTheDocument();
    expect(header).toHaveTextContent("header read");

    rerender(list(queries, "b", load));
    await waitFor(() => expect(queries.isFetching()).toBe(1));
    await act(async () => answer({ items: [], total: 0, note: "empty" }));
    expect(await screen.findByText("nothing, empty")).toBeInTheDocument();
    // The same element as before, so that what is focused in it stays focused.
    expect(header).toBeInTheDocument();
    expect(header).toHaveTextContent("header empty");
  });

  test("keeps its header over a failure, without a page", async () => {
    render(list(client(), "a", () => Promise.reject(new Error("no"))));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("header without a page")).toBeInTheDocument();
  });

  test("starts at the first page again where the list is another one", async () => {
    const load = vi.fn((page: number) => Promise.resolve({ items: [`row ${page}`], total: 45, note: "" }));
    const queries = client();
    const { rerender } = render(list(queries, "a", load));
    await screen.findByText("row 1");
    await userEvent.click(screen.getByRole("button", { name: "2" }));
    await screen.findByText("row 2");
    load.mockClear();

    rerender(list(queries, "b", load));

    await waitFor(() => expect(load).toHaveBeenCalled());
    expect(await screen.findByText("row 1")).toBeInTheDocument();
    expect(load.mock.calls.map(([page]) => page)).toEqual([1]);
  });

  test("says that the period has no commit rather than what it otherwise says of nothing", async () => {
    render(
      list(client(), "a", () => Promise.resolve({ items: [], total: 0, note: "empty", period: { commits: 0 } })),
    );

    expect(await screen.findByText("No commit was written in this period.")).toBeInTheDocument();
    expect(screen.queryByText("nothing, empty")).not.toBeInTheDocument();
  });
});

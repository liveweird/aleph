import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { LAYOUT_DEADLINE_MS } from "../hooks/useGraphLayoutWorker";
import i18n from "../i18n";
import { FakeWorker } from "../test/fakeWorker";
import { chain, dependency, element } from "../test/graph";
import { stubFlow } from "../test/reactFlowStub";
import { act, fireEvent, renderWithProviders, screen, within } from "../test/render";
import { GRAPH_NODE_HEIGHT, GRAPH_NODE_WIDTH, LARGE_GRAPH_NODES } from "../utils/graphLayout";
import type { GraphDependency, GraphElement, GraphSelection } from "../utils/graphModel";
import DependencyGraph from "./DependencyGraph";
import { LABEL_LIMIT } from "../utils/graphLayout";

vi.mock("@xyflow/react", () => import("../test/reactFlowStub"));

const STORE = element("store", { name: "UserStore", parent: { id: "p1", name: "app.users" } });
const ROUTES = element("routes", {
  name: "userRoutes",
  kind: "kotlin.function",
  category: "CALLABLE",
  parent: { id: "p2", name: "app.http" },
});
const SPEC = element("spec", { name: "UserSpec", test: true, external: true, parent: { id: "p1", name: "app.users" } });
const AUDIT = element("audit", { name: "Audit", context: true });
const NODES = [STORE, ROUTES, SPEC, AUDIT];
const EDGES = [
  dependency("routes", "store", ["CALL", "EXACT", 12], ["TYPE_USE", "EXACT", 3], ["CALL", "CANDIDATE", 2]),
  dependency("spec", "store", ["ACCESS", "CONTAINER", 1]),
  dependency("store", "audit", ["CALL", "CANDIDATE", 1]),
];

const onSelect = vi.fn();
const onOpen = vi.fn();

/** The page's part: it holds the selection. */
function Harness({ nodes = NODES, edges = EDGES }: { nodes?: GraphElement[]; edges?: GraphDependency[] }) {
  const [selection, setSelection] = useState<GraphSelection | null>(null);
  return (
    <DependencyGraph
      nodes={nodes}
      edges={edges}
      selection={selection}
      onSelectionChange={(next) => {
        onSelect(next);
        setSelection(next);
      }}
      onOpenNode={onOpen}
    />
  );
}

const node = (name: RegExp) => screen.getByRole("button", { name });
const edge = (pair: string) => screen.getByTestId(`edge:${pair}`);
const line = (pair: string) => within(edge(pair)).getByTestId("edge-path").dataset;
const current = () => document.querySelector('[aria-current="true"]')?.getAttribute("aria-label");

beforeEach(() => {
  stubFlow.reset();
  onSelect.mockReset();
  onOpen.mockReset();
  // The canvas is 1200 x 800 on screen, so that every node of a small graph is in view.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 1200, 800),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("what is drawn", () => {
  test("names each element by its words, its category and what marks it", () => {
    renderWithProviders(<Harness />);

    expect(node(/^UserStore class, Type$/)).toBeInTheDocument();
    expect(node(/^userRoutes function, Callable$/)).toBeInTheDocument();
    expect(node(/^UserSpec class test external, Type$/)).toHaveAttribute("data-external", "true");
    expect(node(/^Audit class, Type, outside the scope$/)).toHaveAttribute("data-context", "true");
    expect(node(/^UserStore/)).toHaveAttribute("data-category", "TYPE");
    expect(screen.getByRole("group", { name: "Dependency graph. Elements: 4, dependencies: 3." }))
      .toHaveAccessibleDescription(/Arrow keys move/);
  });

  test("shortens a long container name on the box and keeps the whole of it for name and tooltip", () => {
    const config = element("config", { name: "dev.aleph.shop.config", kind: "jvm.package", category: "NAMESPACE" });
    renderWithProviders(<Harness nodes={[config]} edges={[]} />);

    const box = node(/^dev\.aleph\.shop\.config package, Namespace$/);
    expect(box.querySelector("bdi")).toHaveTextContent("…shop.config");
    expect(box.querySelectorAll("wbr")).toHaveLength(1);
    expect(box).toHaveAttribute("title", "dev.aleph.shop.config (package)");
  });

  test("names a box that is cut in the middle by what it reads, then by the whole name", () => {
    const long = "AbstractTransactionalOrderRepositoryImplementationForPostgres";
    renderWithProviders(<Harness nodes={[element("long", { name: long })]} edges={[]} />);

    expect(node(/^AbstractTransacti…/)).toHaveAccessibleName(
      `AbstractTransacti…ationForPostgres class, Type, full name ${long}`,
    );
  });

  test("draws the surest certainty as the line and counts the weaker ones beside it", () => {
    renderWithProviders(<Harness />);

    expect(line("routes>store")).toMatchObject({ dash: "none", cap: "butt" });
    expect(line("spec>store")).toMatchObject({ dash: "1 5", cap: "round" });
    expect(line("store>audit")).toMatchObject({ dash: "9 6" });
    expect(Number(line("routes>store").width)).toBeGreaterThan(Number(line("spec>store").width));
    expect(within(edge("routes>store")).getByRole("button")).toHaveTextContent(
      "Call or reference 12, Type use 3, +2 candidate",
    );
    expect(within(edge("routes>store")).getByRole("button")).toHaveAccessibleName(
      "Call or reference 12, Type use 3, +2 candidate: userRoutes to UserStore. "
        + "Call or reference 12 (exact), Type use 3 (exact), Call or reference 2 (candidate)",
    );
  });

  test("announces each line by the names of its ends, not their ids", () => {
    renderWithProviders(<Harness />);

    expect(edge("routes>store")).toHaveAttribute("data-announced", "Dependency from userRoutes to UserStore");
  });

  test("says external once where the kind's own words say it", () => {
    const external = (id: string, over: Partial<GraphElement>) => element(id, { external: true, ...over });
    renderWithProviders(
      <Harness
        nodes={[external("kotlin", { kindLabel: "external package" }), external("lib", { kindLabel: "class" })]}
        edges={[]}
      />,
    );

    expect(node(/^kotlin external package, Type$/).textContent).toBe("kotlin external package");
    expect(node(/^lib class external, Type$/)).toBeInTheDocument();
  });

  test("counts the categories a label has no room for", () => {
    const edges = [dependency("routes", "store", ["CALL", "EXACT", 4], ["IMPORT", "EXACT", 3], ["ACCESS", "EXACT", 1])];
    renderWithProviders(<Harness edges={edges} />);

    expect(within(edge("routes>store")).getByRole("button")).toHaveTextContent(
      "Call or reference 4, Import 3, +1 more",
    );
  });

  test("frames the elements by parent", () => {
    renderWithProviders(<Harness />);

    expect([...document.querySelectorAll("[data-frame]")].map((f) => f.textContent).sort()).toEqual([
      "app.http",
      "app.users",
    ]);
  });

  test("frames a lone parent only beside elements that have none", () => {
    const { unmount } = renderWithProviders(<Harness nodes={[STORE, AUDIT]} edges={[]} />);
    expect(screen.getByText("app.users")).toBeInTheDocument();
    unmount();

    renderWithProviders(<Harness nodes={[STORE, SPEC]} edges={[]} />);
    expect(screen.queryByText("app.users")).not.toBeInTheDocument();
  });

  test("fits a new set of elements, and leaves the view alone for a selection", async () => {
    renderWithProviders(<Harness />);
    const fits = stubFlow.fits.length;
    expect(stubFlow.fits.at(-1)).toEqual(["audit", "routes", "spec", "store"]);

    await userEvent.click(node(/^UserStore/));

    expect(stubFlow.fits).toHaveLength(fits);
  });

  test("passes the zoom floor, the scheme and translated control names to the canvas", async () => {
    await i18n.changeLanguage("pl");
    renderWithProviders(<Harness />);
    const flow = screen.getByTestId("flow");

    expect(flow).toHaveAttribute("data-min-zoom", "0.05");
    expect(flow).toHaveAttribute("data-color-mode", "light");
    expect(flow).toHaveAttribute("data-virtualized", "false");
    expect(flow.dataset.controls).toBe("Sterowanie widokiem|Przybliż|Oddal|Dopasuj widok");
  });

  test("says so when there is nothing to draw", () => {
    renderWithProviders(<Harness nodes={[]} edges={[]} />);

    expect(screen.getByText("Nothing to draw here.")).toBeInTheDocument();
    expect(screen.queryByTestId("flow")).not.toBeInTheDocument();
  });

  test("explains the glyphs, lines and keys in a legend", async () => {
    renderWithProviders(<Harness />);

    await userEvent.click(screen.getByRole("button", { name: "Legend" }));

    expect(await screen.findByText("Namespace")).toBeInTheDocument();
    expect(screen.getByText("Solid: exact")).toBeInTheDocument();
    expect(screen.getByText("Dashed box: outside the scope")).toBeInTheDocument();
  });

  test("labels every edge of a small graph, and of a large one only those of the selection", async () => {
    const { nodes, edges } = chain(LABEL_LIMIT + 2);
    renderWithProviders(<Harness nodes={nodes} edges={edges} />);
    const labels = () => screen.queryAllByRole("button", { name: /^Call or reference/ });
    expect(labels()).toHaveLength(0);

    await userEvent.click(node(/^n1 /));

    expect(labels()).toHaveLength(2);
  });

  test("labels a hub's dependencies only while they fit, the rest on hover and focus", async () => {
    const others = chain(LABEL_LIMIT + 1).nodes;
    // The later an element, the heavier its dependency.
    const edges = others.map((n, index) => dependency("hub", n.id, ["CALL", "EXACT", index + 1]));
    renderWithProviders(<Harness nodes={[element("hub"), ...others]} edges={edges} />);
    const label = (id: string) => within(edge(`hub>${id}`)).queryByRole("button");
    // A label's name begins with what is written on it: the words, or the count alone.
    const labels = () => screen.queryAllByRole("button", { name: /^(Call or reference )?\d+[ :]/ });
    expect(labels()).toHaveLength(0);

    await userEvent.click(node(/^hub /));

    expect(labels().length).toBeGreaterThan(0);
    expect(labels().length).toBeLessThan(edges.length);
    // The heaviest has its place; where only the count fits, the count is written and the name says the rest.
    expect(label(others.at(-1)!.id)).toBeInTheDocument();
    for (const shown of labels()) expect(shown.textContent).toMatch(/^(\d+|Call or reference \d+)$/);
    expect(labels().some((shown) => /^\d+$/.test(shown.textContent!))).toBe(true);
    const short = labels().find((shown) => /^\d+$/.test(shown.textContent!))!;
    for (const shown of labels()) expect(shown.getAttribute("aria-label")!.startsWith(shown.textContent!)).toBe(true);
    expect(short).toHaveAccessibleName(
      new RegExp(`^(\\d+): hub to n\\d+\\. Call or reference \\1 \\(exact\\)$`),
    );
    const hidden = others.filter((n) => !label(n.id))[0].id;

    await userEvent.hover(edge(`hub>${hidden}`));
    expect(label(hidden)).toHaveTextContent(/^Call or reference \d+$/);
    await userEvent.unhover(edge(`hub>${hidden}`));
    expect(label(hidden)).not.toBeInTheDocument();

    await userEvent.hover(screen.getByTestId(`node:${hidden}`));
    expect(label(hidden)).toBeInTheDocument();
    await userEvent.unhover(screen.getByTestId(`node:${hidden}`));
    expect(label(hidden)).not.toBeInTheDocument();

    act(() => within(screen.getByTestId(`node:${hidden}`)).getByRole("button").focus());
    expect(label(hidden)).toBeInTheDocument();
  });

  test("shows the label of an edge pointed at in a picture with too many to label", async () => {
    const { nodes, edges } = chain(LABEL_LIMIT + 2);
    renderWithProviders(<Harness nodes={nodes} edges={edges} />);

    await userEvent.hover(edge("n0>n1"));

    expect(within(edge("n0>n1")).getByRole("button")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Call or reference/ })).toHaveLength(1);
  });

  test("draws the light lines faint and the heavy ones in full", () => {
    const edges = [dependency("routes", "store", ["CALL", "EXACT", 500]), dependency("spec", "store", ["CALL", "EXACT", 1])];
    renderWithProviders(<Harness edges={edges} />);

    expect(Number(line("routes>store").opacity)).toBe(1);
    expect(Number(line("spec>store").opacity)).toBeLessThan(0.4);
    expect(Number(line("spec>store").width)).toBeLessThan(1);
  });

  test("keeps the selection's lines in full and fades the others further", async () => {
    renderWithProviders(<Harness />);
    const resting = Number(line("store>audit").opacity);

    await userEvent.click(node(/^userRoutes/));

    expect(Number(line("routes>store").opacity)).toBe(1);
    expect(Number(line("store>audit").opacity)).toBeLessThan(resting / 2);
  });

  test("says at the frame what its packages' names all begin with, and leaves that off the boxes", () => {
    const inShop = (id: string, name: string) =>
      element(id, { name, qualifiedName: name, kind: "jvm.package", category: "NAMESPACE", parent: { id: "m", name: "shop" } });
    renderWithProviders(<Harness nodes={[inShop("a", "dev.aleph.http"), inShop("b", "dev.aleph.users")]} edges={[]} />);

    // The only frame is drawn too: without it the names would have lost their beginning.
    expect([...document.querySelectorAll("[data-frame]")].map((f) => f.textContent)).toEqual(["shop · dev.aleph"]);
    const box = node(/^dev\.aleph\.http package, Namespace$/);
    expect(box.querySelector("bdi")).toHaveTextContent(/^http$/);
    expect(box).toHaveAttribute("title", "dev.aleph.http (package)");
  });
});

describe("selecting with a pointer", () => {
  test("a click selects an element, marks its dependencies in the accent and says so", async () => {
    renderWithProviders(<Harness />);

    await userEvent.click(node(/^userRoutes/));

    expect(onSelect).toHaveBeenLastCalledWith({ type: "node", id: "routes" });
    expect(current()).toMatch(/^userRoutes/);
    expect(line("routes>store").stroke).toBe("var(--aleph-accent-ink)");
    expect(edge("routes>store").dataset.marker).toBe("var(--aleph-accent-ink)");
    expect(line("spec>store").stroke).toBe("var(--aleph-graph-line)");
    expect(screen.getByRole("status")).toHaveTextContent("Selected element: userRoutes");
  });

  test("a click on an edge or its label selects the dependency", async () => {
    renderWithProviders(<Harness />);

    await userEvent.click(within(edge("spec>store")).getByRole("button"));

    expect(onSelect).toHaveBeenLastCalledWith({ type: "edge", sourceId: "spec", targetId: "store" });
    expect(line("spec>store").stroke).toBe("var(--aleph-accent-ink)");
    expect(screen.getByRole("status")).toHaveTextContent(/Selected dependency: Access 1: UserSpec to UserStore/);
  });

  test("a click on the background clears the selection", async () => {
    renderWithProviders(<Harness />);
    await userEvent.click(node(/^UserStore/));

    await userEvent.click(screen.getByTestId("pane"));

    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(current()).toBeUndefined();
  });

  test("a double click opens an element", async () => {
    renderWithProviders(<Harness />);

    await userEvent.dblClick(node(/^UserStore/));

    expect(onOpen).toHaveBeenCalledExactlyOnceWith("store");
  });

  test("a context element opens at once, and only once for a double click", async () => {
    renderWithProviders(<Harness />);

    await userEvent.click(node(/^Audit/));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith("audit");
    expect(onSelect).not.toHaveBeenCalled();

    onOpen.mockReset();
    fireEvent.doubleClick(screen.getByTestId("node:audit"));
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe("using the keyboard", () => {
  const press = (keys: string) => userEvent.keyboard(keys);

  test("Tab reaches one element, and the arrows, Home and End move from there", async () => {
    renderWithProviders(<Harness />);
    const buttons = screen.getAllByRole("button").filter((b) => b.dataset.category);
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    const first = buttons.find((b) => b.tabIndex === 0)!;

    act(() => first.focus());
    await press("{End}");
    const last = document.activeElement as HTMLElement;
    expect(last).not.toBe(first);
    expect(last.tabIndex).toBe(0);
    expect(first.tabIndex).toBe(-1);

    await press("{Home}");
    expect(document.activeElement).toBe(first);

    await press("{ArrowRight}");
    expect(document.activeElement).not.toBe(first);
    await press("{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    // At the edge the focus stays.
    expect(document.activeElement).toHaveAttribute("data-category");
  });

  test("Enter selects, Shift+Enter opens, Escape clears", async () => {
    renderWithProviders(<Harness />);
    act(() => node(/^UserStore/).focus());

    await press("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith({ type: "node", id: "store" });

    onSelect.mockReset();
    await press("{Shift>}{Enter}{/Shift}");
    expect(onOpen).toHaveBeenCalledExactlyOnceWith("store");
    expect(onSelect).not.toHaveBeenCalled();

    await press("{Escape}");
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  test("E steps through the focused element's dependencies, Shift+E back", async () => {
    renderWithProviders(<Harness />);
    act(() => node(/^UserStore/).focus());

    await press("e");
    expect(onSelect).toHaveBeenLastCalledWith({ type: "edge", sourceId: "store", targetId: "audit" });
    await press("e");
    expect(onSelect).toHaveBeenLastCalledWith({ type: "edge", sourceId: "routes", targetId: "store" });
    await press("{Shift>}E{/Shift}");
    expect(onSelect).toHaveBeenLastCalledWith({ type: "edge", sourceId: "store", targetId: "audit" });
    expect(document.activeElement).toBe(node(/^UserStore/));
  });

  test("leaves a shortcut with a modifier, and E on a lone element, alone", async () => {
    renderWithProviders(<Harness nodes={[STORE]} edges={[]} />);
    act(() => node(/^UserStore/).focus());

    await press("{Control>}e{/Control}");
    await press("e");
    await press("x");

    expect(onSelect).not.toHaveBeenCalled();
  });

  test("a move to a node outside the view brings it in, large enough to read", async () => {
    stubFlow.zoom = 0.2;
    renderWithProviders(<Harness />);
    act(() => node(/^userRoutes/).focus());
    expect(stubFlow.centers).toHaveLength(0);

    await press("{ArrowRight}");

    const [x, y] = screen.getByTestId("node:store").dataset.pos!.split(",").map(Number);
    expect(stubFlow.centers).toEqual([{ x: x + GRAPH_NODE_WIDTH / 2, y: y + GRAPH_NODE_HEIGHT / 2, zoom: 0.75 }]);
  });

  test("focus moves the view only to a node wholly outside it, keeping the zoom", () => {
    stubFlow.x = -100_000;
    renderWithProviders(<Harness />);

    act(() => node(/^UserStore/).focus());

    expect(stubFlow.centers).toHaveLength(1);
    expect(stubFlow.centers[0].zoom).toBe(1);
  });
});

describe("a large graph", () => {
  // Three parents, so that the virtualized canvas has frames to cull.
  const chained = chain(LARGE_GRAPH_NODES + 1);
  const large: ReturnType<typeof chain> = {
    ...chained,
    nodes: chained.nodes.map((n, i) => ({ ...n, parent: { id: `p${i % 3}`, name: `package${i % 3}` } })),
  };

  test("asks before it lays out, then draws everything on a virtualized canvas", async () => {
    renderWithProviders(<Harness {...large} />);
    const gate = screen.getByRole("region", { name: "Large graph" });
    expect(gate).toHaveTextContent(`Elements: ${LARGE_GRAPH_NODES + 1}, dependencies: ${LARGE_GRAPH_NODES}.`);
    expect(screen.queryByTestId("flow")).not.toBeInTheDocument();

    await userEvent.click(within(gate).getByRole("button", { name: "Show everything" }));

    const flow = screen.getByTestId("flow");
    expect(flow).toHaveAttribute("data-drawn-nodes", String(LARGE_GRAPH_NODES + 1));
    expect(flow).toHaveAttribute("data-virtualized", "true");
    expect(screen.getByText("package2")).toBeInTheDocument();
  }, 30_000);

  test("the virtualized canvas takes Tab itself and hands it to a node, once", async () => {
    renderWithProviders(<Harness {...large} />);
    await userEvent.click(screen.getByRole("button", { name: "Show everything" }));
    const canvas = screen.getByRole("group", { name: /^Dependency graph/ });
    expect(canvas).toHaveAttribute("tabindex", "0");

    act(() => canvas.focus());

    const focused = document.activeElement as HTMLElement;
    expect(focused).toHaveAttribute("data-category", "TYPE");
    // Coming back out of a node must not bounce in again.
    fireEvent.focus(canvas, { relatedTarget: focused });
    expect(document.activeElement).toBe(focused);
  }, 30_000);

  test("Show everything lapses once the graph is small again", async () => {
    function Narrowing() {
      const [graph, setGraph] = useState(large);
      return (
        <>
          <button type="button" onClick={() => setGraph(chain(2))}>
            narrow
          </button>
          <button type="button" onClick={() => setGraph(large)}>
            widen
          </button>
          <Harness {...graph} />
        </>
      );
    }
    renderWithProviders(<Narrowing />);
    await userEvent.click(screen.getByRole("button", { name: "Show everything" }));

    await userEvent.click(screen.getByRole("button", { name: "narrow" }));
    expect(screen.getByTestId("flow")).toHaveAttribute("data-drawn-nodes", "2");
    await userEvent.click(screen.getByRole("button", { name: "widen" }));

    expect(screen.getByRole("region", { name: "Large graph" })).toBeInTheDocument();
  }, 30_000);

  test("context elements do not count towards the limit", () => {
    const full = chain(LARGE_GRAPH_NODES);
    renderWithProviders(<Harness nodes={[...full.nodes, AUDIT]} edges={full.edges} />);

    expect(screen.queryByRole("region", { name: "Large graph" })).not.toBeInTheDocument();
    expect(screen.getByTestId("flow")).toHaveAttribute("data-drawn-nodes", String(LARGE_GRAPH_NODES + 1));
  }, 30_000);
});

describe("the layout worker", () => {
  beforeEach(() => {
    FakeWorker.reset();
    vi.stubGlobal("Worker", FakeWorker);
  });

  test("says that it is computing, then draws", () => {
    renderWithProviders(<Harness />);
    expect(screen.getByRole("status")).toHaveTextContent("Computing the layout");

    act(() => FakeWorker.instances[0].answer());

    expect(screen.getByTestId("flow")).toHaveAttribute("data-drawn-nodes", "4");
    expect(screen.queryByText("Computing the layout…")).not.toBeInTheDocument();
  });

  test("keeps the picture while a newer layout is computed", () => {
    function Growing() {
      const [nodes, setNodes] = useState([STORE]);
      return (
        <>
          <button type="button" onClick={() => setNodes([STORE, ROUTES])}>
            grow
          </button>
          <Harness nodes={nodes} edges={[]} />
        </>
      );
    }
    renderWithProviders(<Growing />);
    act(() => FakeWorker.instances[0].answer());

    fireEvent.click(screen.getByRole("button", { name: "grow" }));

    expect(screen.getByText("Computing the layout…")).toBeInTheDocument();
    expect(screen.getByTestId("flow")).toHaveAttribute("data-drawn-nodes", "1");
    act(() => FakeWorker.instances[0].answer());
    expect(screen.getByTestId("flow")).toHaveAttribute("data-drawn-nodes", "2");
  });

  test("stops at its time limit and offers to try again", () => {
    vi.useFakeTimers();
    renderWithProviders(<Harness />);

    act(() => {
      vi.advanceTimersByTime(LAYOUT_DEADLINE_MS);
    });

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("The layout did not finish");
    expect(alert).toHaveTextContent("stopped after 30 seconds");
    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    act(() => FakeWorker.instances[1].answer());
    expect(screen.getByTestId("flow")).toBeInTheDocument();
  });

  test("says that a failed layout failed, not that it ran out of time", () => {
    renderWithProviders(<Harness />);
    const [worker] = FakeWorker.instances;

    act(() => worker.reply({ id: worker.posted[0].id, error: "boom" }));

    expect(screen.getByRole("alert")).toHaveTextContent("The layout failed");
    expect(screen.getByRole("alert")).not.toHaveTextContent("boom");
    expect(screen.queryByTestId("flow")).not.toBeInTheDocument();
  });
});

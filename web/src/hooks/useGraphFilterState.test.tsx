import { describe, expect, test } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useGraphFilterState } from "./useGraphFilterState";

const KINDS = ["kotlin.calls", "kotlin.implements"];
const mount = (kinds: readonly string[] = KINDS, loading = false) =>
  renderHook(() => useGraphFilterState("graph", kinds, loading));

describe("useGraphFilterState", () => {
  test("starts with every dependency, and without libraries and test code", () => {
    const { result } = mount();

    expect(result.current.values).toEqual({ external: false, test: false });
    expect(result.current).toMatchObject({ activeFilterCount: 0, emptied: [], ready: true });
  });

  test("asks for what is left on, counts what is narrowed, and remembers it", () => {
    const { result } = mount();

    act(() => result.current.categories.setHidden(new Set(["IMPORT"])));
    act(() => result.current.kinds.setHidden(new Set(["kotlin.calls"])));
    act(() => result.current.certainties.setHidden(new Set(["CANDIDATE"])));
    act(() => result.current.setExternal(true));
    act(() => result.current.setTest(true));

    expect(result.current.values.category).not.toContain("IMPORT");
    expect(result.current.values.category).toContain("CALL");
    expect(result.current.values.kind).toEqual(["kotlin.implements"]);
    expect(result.current.values.certainty).toEqual(["EXACT", "CONTAINER"]);
    expect(result.current.values.external).toBeUndefined();
    expect(result.current.values.test).toBeUndefined();
    // Five differences from how the page starts.
    expect(result.current.activeFilterCount).toBe(5);
    expect(mount().result.current.values).toEqual(result.current.values);

    act(() => result.current.reset());

    expect(result.current.values).toEqual({ external: false, test: false });
    expect(result.current).toMatchObject({ external: false, test: false, activeFilterCount: 0 });
  });

  test("shares the choice of libraries with every picture, and keeps the switch of test code to its own", () => {
    const own = { test: "q.test", certainties: "q.certainties", uncertain: ["CANDIDATE"] } as const;
    const graph = mount();
    const query = renderHook(() => useGraphFilterState("graph", KINDS, false, own));

    act(() => graph.result.current.setExternal(true));
    act(() => graph.result.current.setTest(true));

    expect(query.result.current.external).toBe(true);
    expect(query.result.current.test).toBe(false);
  });

  test("shows what was left out without touching the rest, or everything at once", () => {
    const { result } = mount();
    act(() => result.current.certainties.setHidden(new Set(["CANDIDATE"])));

    act(() => result.current.showLeftOut({ external: false, test: true }));
    expect(result.current.external).toBe(false);
    expect(result.current.test).toBe(true);

    act(() => result.current.showLeftOut({ external: true, test: false }));
    expect(result.current.values).toEqual({ certainty: ["EXACT", "CONTAINER"] });
    expect(result.current.activeFilterCount).toBe(3);

    act(() => result.current.reset());
    act(() => result.current.certainties.setHidden(new Set(["CANDIDATE"])));
    act(() => result.current.showEverything());
    expect(result.current.values).toEqual({});
  });

  test("starts and resets with the certainties a picture starts without, and counts only what differs", () => {
    const start = { test: "q.test", certainties: "q.certainties", uncertain: ["CANDIDATE"] } as const;
    const { result } = renderHook(() => useGraphFilterState("graph", KINDS, false, start));
    expect(result.current.values.certainty).toEqual(["EXACT", "CONTAINER"]);
    expect(result.current.activeFilterCount).toBe(0);

    act(() => result.current.certainties.setHidden(new Set()));
    expect(result.current.values.certainty).toBeUndefined();
    expect(result.current.activeFilterCount).toBe(1);
    // The graph of a scope keeps its own choice.
    expect(mount().result.current).toMatchObject({ activeFilterCount: 0, values: { external: false, test: false } });

    act(() => result.current.certainties.setHidden(new Set(["EXACT"])));
    expect(result.current.activeFilterCount).toBe(1);
    act(() => result.current.reset());
    expect(result.current.values.certainty).toEqual(["EXACT", "CONTAINER"]);
    act(() => result.current.showEverything());
    expect(result.current.values).toEqual({});
  });

  test("names the lists that are off as a whole", () => {
    const { result } = mount();

    act(() => result.current.certainties.setHidden(new Set(["EXACT", "CONTAINER", "CANDIDATE"])));
    act(() => result.current.kinds.setHidden(new Set(KINDS)));

    expect(result.current.emptied).toEqual(["kinds", "certainties"]);
  });

  test("waits for the kinds only when a stored choice needs them", () => {
    expect(mount([], true).result.current).toMatchObject({ ready: true, emptied: [] });

    localStorage.setItem("aleph.viewSettings.graph.filter.hiddenKinds", JSON.stringify(["kotlin.calls"]));

    expect(mount([], true).result.current.ready).toBe(false);
    expect(mount().result.current.values.kind).toEqual(["kotlin.implements"]);
  });
});

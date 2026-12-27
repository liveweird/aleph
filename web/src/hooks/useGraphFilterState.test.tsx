import { describe, expect, test } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useGraphFilterState } from "./useGraphFilterState";

const KINDS = ["kotlin.calls", "kotlin.implements"];
const mount = (kinds: readonly string[] = KINDS, loading = false) =>
  renderHook(() => useGraphFilterState("graph", kinds, loading));

describe("useGraphFilterState", () => {
  test("starts with everything on and narrows nothing", () => {
    const { result } = mount();

    expect(result.current.values).toEqual({
      category: undefined,
      kind: undefined,
      certainty: undefined,
      external: true,
      test: true,
    });
    expect(result.current).toMatchObject({ activeFilterCount: 0, nothing: false, ready: true });
  });

  test("asks for what is left on, counts what is narrowed, and remembers it", () => {
    const { result } = mount();

    act(() => result.current.categories.setHidden(new Set(["IMPORT"])));
    act(() => result.current.kinds.setHidden(new Set(["kotlin.calls"])));
    act(() => result.current.certainties.setHidden(new Set(["CANDIDATE"])));
    act(() => result.current.setExternal(false));
    act(() => result.current.setTest(false));

    expect(result.current.values.category).not.toContain("IMPORT");
    expect(result.current.values.category).toContain("CALL");
    expect(result.current.values.kind).toEqual(["kotlin.implements"]);
    expect(result.current.values.certainty).toEqual(["EXACT", "CONTAINER"]);
    expect(result.current.values).toMatchObject({ external: false, test: false });
    expect(result.current.activeFilterCount).toBe(5);
    expect(mount().result.current.values).toEqual(result.current.values);
  });

  test("says that there is nothing to ask for when a whole list is off", () => {
    const { result } = mount();

    act(() => result.current.certainties.setHidden(new Set(["EXACT", "CONTAINER", "CANDIDATE"])));

    expect(result.current.nothing).toBe(true);
  });

  test("waits for the kinds only when a stored choice needs them", () => {
    expect(mount([], true).result.current).toMatchObject({ ready: true, nothing: false });

    localStorage.setItem("aleph.viewSettings.graph.filter.hiddenKinds", JSON.stringify(["kotlin.calls"]));

    expect(mount([], true).result.current.ready).toBe(false);
    expect(mount().result.current.values.kind).toEqual(["kotlin.implements"]);
  });
});

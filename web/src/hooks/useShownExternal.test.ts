import { afterEach, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { rememberShownFrom, setShownExternal, useShownExternal } from "./useShownExternal";

const KEY = "aleph.viewSettings.shown.external";
const mount = () => renderHook(() => useShownExternal());

describe("useShownExternal", () => {
  afterEach(() => vi.restoreAllMocks());

  test("starts without libraries, also where something else is stored", () => {
    expect(mount().result.current[0]).toBe(false);

    localStorage.setItem(KEY, JSON.stringify("yes"));
    expect(mount().result.current[0]).toBe(false);
  });

  test("tells everyone who reads it of a change, and keeps it", () => {
    const first = mount();
    const second = mount();

    act(() => first.result.current[1](true));
    expect(first.result.current[0]).toBe(true);
    expect(second.result.current[0]).toBe(true);
    expect(localStorage.getItem(KEY)).toBe("true");

    first.unmount();
    second.unmount();
    expect(mount().result.current[0]).toBe(true);

    act(() => setShownExternal(false));
    expect(mount().result.current[0]).toBe(false);
  });

  test("still switches on a device that does not keep it", () => {
    const refused = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    const { result } = mount();

    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
    act(() => result.current[1](false));
    expect(result.current[0]).toBe(false);
    act(() => result.current[1](true));

    // Once the device keeps it again, what it keeps is what is read.
    refused.mockRestore();
    act(() => result.current[1](true));
    localStorage.clear();
    expect(mount().result.current[0]).toBe(false);
  });
});

describe("a choice made in another tab", () => {
  const elsewhere = (key: string | null) => act(() => void window.dispatchEvent(new StorageEvent("storage", { key })));
  afterEach(() => vi.restoreAllMocks());

  test("is followed at once, a cleared storage included", () => {
    const { result } = mount();

    localStorage.setItem(KEY, "true");
    elsewhere(KEY);
    expect(result.current[0]).toBe(true);

    localStorage.clear();
    elsewhere(null);
    expect(result.current[0]).toBe(false);
  });

  test("holds over one that this device would not keep", () => {
    const { result } = mount();
    const refused = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    act(() => result.current[1](true));
    refused.mockRestore();

    localStorage.setItem(KEY, "false");
    elsewhere(KEY);

    expect(result.current[0]).toBe(false);
  });
});

describe("rememberShownFrom", () => {
  afterEach(() => vi.restoreAllMocks());

  test.each([
    ["navigate", "true"],
    ["reload", null],
    ["back_forward", null],
  ])("takes the address of a document that was come to by %s as %o", (type, kept) => {
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([{ type } as unknown as PerformanceEntry]);

    rememberShownFrom("?external=on");

    expect(localStorage.getItem(KEY)).toBe(kept);
  });

  test.each([
    ["?external=on", "true"],
    ["?revision=8&external=on&level=FILE", "true"],
    ["?external=off", null],
    ["?external=true", null],
    ["", null],
  ])("reads of %o only that libraries are shown", (search, kept) => {
    rememberShownFrom(search);

    expect(localStorage.getItem(KEY)).toBe(kept);
  });

  test("leaves the device's choice where the address says nothing", () => {
    act(() => setShownExternal(true));

    rememberShownFrom("");
    rememberShownFrom("?external=off");

    expect(localStorage.getItem(KEY)).toBe("true");
    act(() => setShownExternal(false));
  });
});

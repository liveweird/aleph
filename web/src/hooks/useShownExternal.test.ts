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

describe("rememberShownFrom", () => {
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

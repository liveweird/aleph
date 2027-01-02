import { describe, expect, test, vi } from "vitest";
import { Router } from "react-router-dom";
import { act, renderHook } from "@testing-library/react";
import { useEndpointsAddress } from "./useEndpointsAddress";

describe("what is typed in the filter", () => {
  test("is one step for Back, also while the address has not caught up", () => {
    // A router whose address stays as it is: what a key pressed before it has followed sees.
    const navigator = { createHref: () => "", go: vi.fn(), push: vi.fn(), replace: vi.fn() };
    const { result } = renderHook(() => useEndpointsAddress(5), {
      wrapper: ({ children }) => (
        <Router location="/repositories/3/endpoints?revision=5" navigator={navigator}>
          {children}
        </Router>
      ),
    });

    act(() => result.current.search("o"));
    act(() => result.current.search("or"));
    act(() => result.current.search("ord"));

    expect(result.current.typed).toBe("ord");
    expect(navigator.push).toHaveBeenCalledTimes(1);
    expect(navigator.replace.mock.calls.map(([to]) => to.search)).toEqual(["?revision=5&q=or", "?revision=5&q=ord"]);
  });
});

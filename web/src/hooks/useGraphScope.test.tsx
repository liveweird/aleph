import { describe, expect, test } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { useGraphScope } from "./useGraphScope";

const QUERY = "#query=MATCH%20(a)%20RETURN%20a";

function at(address: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>
  );
  return renderHook(() => ({ scope: useGraphScope(8), location: useLocation() }), { wrapper });
}

describe("the scope in the address", () => {
  test("keeps the fragment as it writes the revision into the address", async () => {
    const { result } = at(`/repositories/3/graph${QUERY}`);
    await waitFor(() => expect(result.current.location.search).toBe("?revision=8&level=NAMESPACE"));
    expect(result.current.location.hash).toBe(QUERY);
  });

  test("keeps it on every move", async () => {
    const { result } = at(`/repositories/3/graph?revision=8&level=FILE${QUERY}`);
    act(() => result.current.scope.show(4, "DECLARATION"));
    await waitFor(() => expect(result.current.location.search).toBe("?revision=8&level=DECLARATION&scope=4"));
    expect(result.current.location.hash).toBe(QUERY);
  });
});

describe("the picture in the address", () => {
  test("holds the settings of the groups, a chosen grouping wherever it moves", async () => {
    const { result } = at(`/repositories/3/graph?view=groups${QUERY}`);
    await waitFor(() => expect(result.current.location.search).toBe("?revision=8&view=groups"));
    expect([result.current.scope.view, result.current.scope.by, result.current.scope.grain]).toEqual(["groups", "coupling", "COARSE"]);

    act(() => result.current.scope.cut("FINE"));
    await waitFor(() => expect(result.current.location.search).toBe("?revision=8&view=groups&grain=FINE"));
    act(() => result.current.scope.arrange("package"));
    await waitFor(() => expect(result.current.location.search).toBe("?revision=8&view=groups&by=package&grain=FINE"));
    // Inside a place by package is the default, and the choice stays all the same.
    act(() => result.current.scope.show(4));
    await waitFor(() => expect(result.current.location.search).toBe("?revision=8&view=groups&by=package&grain=FINE&scope=4"));
    expect(result.current.scope.by).toBe("package");
    act(() => result.current.scope.look("dependencies"));
    await waitFor(() => expect(result.current.location.search).toBe("?revision=8&scope=4"));
    expect(result.current.location.hash).toBe(QUERY);
    expect(result.current.location.state).toEqual({ switched: true });
  });
});

import { describe, expect, test } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { clearSession } from "../api/session";
import { notifyAuthChange } from "../auth";
import { signInAsUser } from "../test/session";
import { PeriodProvider, usePeriod, usePeriodAddress } from "./usePeriod";

function at(address: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[address]}>
      <PeriodProvider>
        <Routes>
          <Route path="/repositories/:id/*" element={children} />
        </Routes>
      </PeriodProvider>
    </MemoryRouter>
  );
  return renderHook(
    () => {
      usePeriodAddress();
      return { ...usePeriod(), location: useLocation(), navigate: useNavigate() };
    },
    { wrapper },
  );
}

describe("the period of a repository", () => {
  test("is the whole history until one is chosen, and then nothing is added", () => {
    const { result } = at("/repositories/3/co-changes?view=x");

    expect(result.current.period).toBeUndefined();
    expect(result.current.query).toEqual({});
    expect(result.current.key).toEqual([]);
    expect(result.current.keep("/repositories/3")).toBe("/repositories/3");
    expect(result.current.location.search).toBe("?view=x");
  });

  test("is read from the address at once, and put back into one that leaves it out", async () => {
    const { result } = at("/repositories/3/co-changes?last=30d");
    expect(result.current.query).toEqual({ last: "30d" });
    expect(result.current.key).toEqual(["last=30d"]);

    act(() => void result.current.navigate("/repositories/3/graph?scope=4#query=a", { state: { switched: true } }));

    await waitFor(() => expect(result.current.location.search).toBe("?scope=4&last=30d"));
    expect(result.current.location.hash).toBe("#query=a");
    expect(result.current.location.state).toEqual({ switched: true });
    expect(result.current.period).toEqual({ last: "30d" });
  });

  test("is chosen in the address too, and the whole history takes it out again", async () => {
    const { result } = at("/repositories/3/co-changes?view=x#q");

    act(() => result.current.setPeriod({ since: "2024-01-02", until: "2024-01-31" }));
    await waitFor(() => expect(result.current.location.search).toBe("?view=x&since=2024-01-02&until=2024-01-31"));
    expect(result.current.location.hash).toBe("#q");

    act(() => result.current.setPeriod(undefined));
    await waitFor(() => expect(result.current.location.search).toBe("?view=x"));
    expect(result.current.period).toBeUndefined();
  });

  test("is kept for each repository by itself", async () => {
    const { result } = at("/repositories/3?last=90d");

    act(() => void result.current.navigate("/repositories/4"));
    expect(result.current.period).toBeUndefined();
    expect(result.current.location.search).toBe("");

    act(() => void result.current.navigate("/repositories/3"));
    await waitFor(() => expect(result.current.location.search).toBe("?last=90d"));
  });

  test("takes out of the address what is no period, and leaves the chosen one", async () => {
    const { result } = at("/repositories/3?last=forever&view=x");
    await waitFor(() => expect(result.current.location.search).toBe("?view=x"));

    act(() => result.current.setPeriod({ last: "6m" }));
    act(() => void result.current.navigate("/repositories/3?since=nonsense"));

    await waitFor(() => expect(result.current.location.search).toBe("?last=6m"));
  });

  test("is forgotten when the sign-in ends", async () => {
    signInAsUser();
    const { result } = at("/repositories/3?last=30d");
    act(() => void result.current.navigate("/repositories/4"));

    act(() => {
      clearSession();
      notifyAuthChange();
    });
    act(() => void result.current.navigate("/repositories/3"));

    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(result.current.location.search).toBe("");
    expect(result.current.period).toBeUndefined();
  });
});

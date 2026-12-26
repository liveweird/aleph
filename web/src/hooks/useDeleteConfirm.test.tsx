import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import { notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { type ReactNode } from "react";
import { useDeleteConfirm } from "./useDeleteConfirm";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe("useDeleteConfirm", () => {
  let toast: MockInstance;

  beforeEach(() => {
    toast = vi.spyOn(notifications, "show").mockReturnValue("id");
  });

  afterEach(() => toast.mockRestore());

  const render = (mutationFn: (row: string) => Promise<unknown>, onSuccess = vi.fn()) =>
    renderHook(() => useDeleteConfirm<string>({ mutationFn, onSuccess, successMessage: "Gone" }), { wrapper });

  test("confirming deletes the requested row, closes, toasts and reports it", async () => {
    const mutationFn = vi.fn().mockResolvedValue(undefined);
    const onSuccess = vi.fn();
    const { result } = render(mutationFn, onSuccess);

    act(() => result.current.requestDelete("row-1"));
    expect(result.current.opened).toBe(true);
    await act(async () => result.current.confirmDelete());

    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("row-1"));
    expect(mutationFn.mock.calls[0][0]).toBe("row-1");
    expect(result.current.opened).toBe(false);
    expect(result.current.target).toBeNull();
    expect(toast).toHaveBeenCalledTimes(1);
  });

  test("cancelling forgets the row; confirming without one does nothing", async () => {
    const mutationFn = vi.fn();
    const { result } = render(mutationFn);

    act(() => result.current.requestDelete("row-1"));
    act(() => result.current.cancelDelete());
    await act(async () => result.current.confirmDelete());

    expect(result.current.target).toBeNull();
    expect(mutationFn).not.toHaveBeenCalled();
  });

  test("a delete in flight cannot be cancelled, and a failed one keeps the dialog open", async () => {
    let fail!: (error: Error) => void;
    const { result } = render(() => new Promise((_resolve, reject) => (fail = reject)));

    act(() => result.current.requestDelete("row-1"));
    await act(async () => result.current.confirmDelete());
    await waitFor(() => expect(result.current.mutation.isPending).toBe(true));
    act(() => result.current.cancelDelete());
    expect(result.current.opened).toBe(true);

    await act(async () => fail(new Error("refused")));
    await waitFor(() => expect(result.current.mutation.isError).toBe(true));
    expect(result.current.target).toBe("row-1");
    expect(toast).not.toHaveBeenCalled();
  });
});

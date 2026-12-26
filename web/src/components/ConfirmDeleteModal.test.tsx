import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import type { DeleteConfirm } from "../hooks/useDeleteConfirm";
import { renderWithProviders, screen } from "../test/render";

function confirm(mutation: { isError: boolean; isPending: boolean; error: Error | null }): DeleteConfirm<string> {
  return {
    target: "Bob",
    opened: true,
    requestDelete: vi.fn(),
    cancelDelete: vi.fn(),
    confirmDelete: vi.fn(),
    mutation: mutation as unknown as DeleteConfirm<string>["mutation"],
  };
}

const modal = (state: DeleteConfirm<string>) => (
  <ConfirmDeleteModal
    confirm={state}
    title="Delete user?"
    errorTitle="Failed to delete user"
    body={(target) => `Delete ${target}?`}
    errorMessage={(error) => `why: ${(error as Error).message}`}
  />
);

describe("ConfirmDeleteModal", () => {
  test("asks about the target and wires both buttons", async () => {
    const state = confirm({ isError: false, isPending: false, error: null });
    renderWithProviders(modal(state));
    expect(await screen.findByText("Delete Bob?")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(state.confirmDelete).toHaveBeenCalledTimes(1);
    expect(state.cancelDelete).toHaveBeenCalledTimes(1);
  });

  test("shows a failure inline", async () => {
    renderWithProviders(modal(confirm({ isError: true, isPending: false, error: new Error("last admin") })));
    expect(await screen.findByRole("alert")).toHaveTextContent("why: last admin");
  });

  test("while deleting, Cancel is disabled", async () => {
    renderWithProviders(modal(confirm({ isError: false, isPending: true, error: null })));
    expect(await screen.findByRole("button", { name: "Cancel" })).toBeDisabled();
  });
});

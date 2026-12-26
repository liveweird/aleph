import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import PaginationBar from "./PaginationBar";
import { renderWithProviders, screen } from "../test/render";

function renderBar(total: number, page = 1) {
  const onPageChange = vi.fn();
  const onPageSizeChange = vi.fn();
  renderWithProviders(
    <PaginationBar total={total} page={page} pageSize={20} onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} />,
  );
  return { onPageChange, onPageSizeChange };
}

describe("PaginationBar", () => {
  test("shows the total and names every icon-only control", async () => {
    const { onPageChange } = renderBar(45, 2);
    expect(screen.getByText("45 total")).toBeInTheDocument();
    for (const name of ["First page", "Previous page", "Next page", "Last page"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole("button", { name: "Last page" }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  test("picking another page size reports it", async () => {
    const { onPageSizeChange } = renderBar(0);
    await userEvent.click(screen.getByRole("combobox", { name: "Rows per page" }));
    await userEvent.click(await screen.findByRole("option", { name: "40 / page" }));
    expect(onPageSizeChange).toHaveBeenCalledWith(40);
  });
});

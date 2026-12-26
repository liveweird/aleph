import { describe, expect, test } from "vitest";
import userEvent from "@testing-library/user-event";
import FilterPanel from "./FilterPanel";
import { renderWithProviders, screen } from "../test/render";

const panel = (count: number) => (
  <FilterPanel activeFilterCount={count} storageKey="things">
    <input aria-label="Name" />
  </FilterPanel>
);

describe("FilterPanel", () => {
  test("is collapsed at first, opens on the toggle, and remembers it", async () => {
    const { unmount } = renderWithProviders(panel(0));
    const toggle = screen.getByRole("button", { name: "Filters" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).not.toHaveAttribute("aria-controls");
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAttribute("aria-controls", "things-filter-panel");
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    unmount();

    renderWithProviders(panel(0));
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
  });

  test("the toggle counts the active filters", () => {
    renderWithProviders(panel(2));
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveTextContent("2");
  });
});

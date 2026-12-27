import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen, within } from "../test/render";
import GraphCategoryChips from "./GraphCategoryChips";

describe("GraphCategoryChips", () => {
  test("offers every dependency category, on unless hidden, and reports the new hidden set", async () => {
    const onHiddenChange = vi.fn();
    renderWithProviders(<GraphCategoryChips hidden={new Set(["IMPORT"])} onHiddenChange={onHiddenChange} />);
    const group = screen.getByRole("group", { name: "Dependencies" });

    expect(within(group).getAllByRole("checkbox")).toHaveLength(9);
    expect(within(group).getByRole("checkbox", { name: "Import" })).not.toBeChecked();
    expect(within(group).getByRole("checkbox", { name: "Call or reference" })).toBeChecked();

    await userEvent.click(within(group).getByRole("checkbox", { name: "Wiring" }));

    expect(onHiddenChange).toHaveBeenCalledWith(new Set(["IMPORT", "WIRING"]));
  });
});

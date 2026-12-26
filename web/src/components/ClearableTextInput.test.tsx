import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import ClearableTextInput from "./ClearableTextInput";
import { renderWithProviders, screen } from "../test/render";

const input = (value: string, onChange: (value: string) => void) => (
  <ClearableTextInput label="Name" value={value} onChange={onChange} clearLabel="Clear name filter" />
);

describe("ClearableTextInput", () => {
  test("reports what is typed, and offers no clear button while empty", async () => {
    const onChange = vi.fn();
    renderWithProviders(input("", onChange));
    expect(screen.queryByRole("button", { name: "Clear name filter" })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Name"), "a");
    expect(onChange).toHaveBeenCalledWith("a");
    expect(screen.getByPlaceholderText("Contains…")).toBeInTheDocument();
  });

  test("its clear button empties the value", async () => {
    const onChange = vi.fn();
    renderWithProviders(input("ali", onChange));
    // Out of the tab order, so it is found by its label whatever the row does with it.
    await userEvent.click(screen.getByLabelText("Clear name filter"));
    expect(onChange).toHaveBeenCalledWith("");
  });
});

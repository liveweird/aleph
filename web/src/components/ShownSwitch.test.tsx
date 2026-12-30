import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen } from "../test/render";
import ShownSwitch from "./ShownSwitch";

describe("ShownSwitch", () => {
  test("is a switch of its label, with what is left out as its description", () => {
    renderWithProviders(<ShownSwitch label="Libraries" checked={false} onChange={() => {}} leftOut="Left out: 3" />);

    const control = screen.getByRole("switch", { name: "Libraries" });
    expect(control).not.toBeChecked();
    expect(control).toHaveAccessibleDescription("Left out: 3");
  });

  test("has no description where nothing is left out", () => {
    renderWithProviders(<ShownSwitch label="Libraries" checked onChange={() => {}} />);

    expect(screen.getByRole("switch", { name: "Libraries" })).not.toHaveAttribute("aria-describedby");
  });

  test("is toggled by the keyboard", async () => {
    const changed = vi.fn();
    renderWithProviders(<ShownSwitch label="Libraries" checked={false} onChange={changed} />);

    await userEvent.tab();
    expect(screen.getByRole("switch", { name: "Libraries" })).toHaveFocus();
    await userEvent.keyboard(" ");

    expect(changed).toHaveBeenCalledWith(true);
  });
});

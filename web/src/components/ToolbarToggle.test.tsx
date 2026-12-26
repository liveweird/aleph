import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import ToolbarToggle from "./ToolbarToggle";
import { renderWithProviders, screen } from "../test/render";

describe("ToolbarToggle", () => {
  test("is a disclosure button naming the section it controls", async () => {
    const onClick = vi.fn();
    renderWithProviders(
      <ToolbarToggle icon={<span />} label="Filters" open onClick={onClick} count={0} controlsId="section" />,
    );
    const button = screen.getByRole("button", { name: "Filters" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).toHaveAttribute("aria-controls", "section");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

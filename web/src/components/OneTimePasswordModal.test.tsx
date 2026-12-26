import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import OneTimePasswordModal from "./OneTimePasswordModal";
import { footerClose, renderWithProviders, screen } from "../test/render";

const REVEAL = { email: "bob@aleph.local", password: "s3cret-Pass_0123" };

describe("OneTimePasswordModal", () => {
  test("renders nothing while there is nothing to reveal", () => {
    renderWithProviders(<OneTimePasswordModal reveal={null} title="User created" onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("survives Escape, and closes only deliberately", async () => {
    const onClose = vi.fn();
    renderWithProviders(<OneTimePasswordModal reveal={REVEAL} title="User created" onClose={onClose} />);
    expect(await screen.findByText(/generated password for bob@aleph\.local/)).toBeInTheDocument();
    expect(screen.queryByText(REVEAL.password)).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(footerClose());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

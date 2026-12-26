import { afterEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { cleanup, renderWithProviders, screen, waitFor } from "../test/render";
import { palette } from "../utils/commandPalette";
import CommandPalette from "./CommandPalette";
import { signInAsAdmin } from "../test/session";

function Probe() {
  const { pathname } = useLocation();
  return <p>at {pathname}</p>;
}

function renderPalette() {
  return renderWithProviders(
    <>
      <CommandPalette />
      <Routes>
        <Route path="*" element={<Probe />} />
      </Routes>
    </>,
  );
}

describe("CommandPalette", () => {
  afterEach(() => {
    cleanup(); // before the store changes, so that nothing is left to re-render
    palette.close();
    vi.restoreAllMocks();
  });

  test("the header trigger lists every page, and a pick navigates", async () => {
    const user = userEvent.setup();
    renderPalette();
    await user.click(screen.getByRole("button", { name: /Jump to a page/ }));
    expect(await screen.findByRole("button", { name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change password" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Users" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Changelog" }));
    expect(await screen.findByText("at /changelog")).toBeInTheDocument();
  });

  test("lists the administration pages to an administrator", async () => {
    signInAsAdmin();
    renderPalette();
    await userEvent.click(screen.getByRole("button", { name: /Jump to a page/ }));
    expect(await screen.findByRole("button", { name: "Users" })).toBeInTheDocument();
  });

  test("the icon trigger of narrow screens opens it too, and a query with no match says so", async () => {
    const user = userEvent.setup();
    renderPalette();
    // Hidden by CSS at the test viewport's width, so it is found by its label rather than its role.
    await user.click(screen.getByLabelText("Search and jump to…"));
    await user.type(await screen.findByPlaceholderText("Jump to a page…"), "zzz");
    expect(await screen.findByText("Nothing found")).toBeInTheDocument();
  });

  test("mod + K opens it", async () => {
    const user = userEvent.setup();
    renderPalette();
    await user.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Home" })).toBeInTheDocument());
  });

  test.each([
    ["Macintosh; Intel Mac OS X", "⌘ K"],
    ["X11; Linux x86_64", "Ctrl K"],
  ])("shows the shortcut of the platform (%s)", async (platform, shortcut) => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(`Mozilla/5.0 (${platform})`);
    renderPalette();
    expect(await screen.findByText(shortcut)).toBeInTheDocument();
  });
});

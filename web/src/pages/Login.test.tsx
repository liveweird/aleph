import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import { getToken } from "../api/session";
import { flagSignedOut } from "../auth";
import { loginResponse } from "../test/fixtures";
import { jsonResponse } from "../test/http";
import { renderWithProviders, screen, waitFor } from "../test/render";
import Login from "./Login";

describe("Login", () => {
  const apiMock = vi.fn();

  beforeEach(() => {
    apiMock.mockReset();
    vi.stubGlobal("fetch", apiMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function submit() {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email"), "user@aleph.local");
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
  }

  function LocationProbe() {
    const location = useLocation();
    return <output data-testid="location">{location.pathname + location.search + location.hash}</output>;
  }

  test("asks the API for nothing until the form is submitted", () => {
    renderWithProviders(<Login />, { route: "/login" });
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(apiMock).not.toHaveBeenCalled();
  });

  test("shows the signed-out banner once, and hides it when typing starts", async () => {
    flagSignedOut();
    const { unmount } = renderWithProviders(<Login />, { route: "/login" });
    expect(screen.getByText("You've been signed out.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email"), "a");
    expect(screen.queryByText("You've been signed out.")).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<Login />, { route: "/login" });
    expect(screen.queryByText("You've been signed out.")).not.toBeInTheDocument();
  });

  test("client-side validation blocks an empty submit without a request", async () => {
    renderWithProviders(<Login />, { route: "/login" });
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Enter a valid email")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
    expect(apiMock).not.toHaveBeenCalled();
  });

  test("a successful login persists the session and restores pathname, search and hash", async () => {
    apiMock.mockResolvedValueOnce(jsonResponse(200, loginResponse()));
    renderWithProviders(
      <><Login /><LocationProbe /></>,
      { route: { pathname: "/login", state: { from: { pathname: "/changelog", search: "?a=1", hash: "#b" } } } },
    );
    await submit();
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/changelog?a=1#b"));
    expect(getToken()).toBe("token-1");
  });

  test.each([
    [401, "Invalid email or password"],
    [429, "Too many sign-in attempts. Try again shortly."],
    [500, "Login failed (500)"],
  ])("a %i shows its message and stores nothing", async (status, message) => {
    apiMock.mockResolvedValueOnce(jsonResponse(status, { title: "x", status }));
    renderWithProviders(<Login />, { route: "/login" });
    await submit();
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(getToken()).toBeNull();
  });

  test.each([
    [new Error("offline"), "Login failed. Check your connection and try again."],
    [new DOMException("slow", "TimeoutError"), "The request timed out. Try again."],
  ])("a request that never answers (%s) says so", async (failure, message) => {
    apiMock.mockRejectedValueOnce(failure);
    renderWithProviders(<Login />, { route: "/login" });
    await submit();
    expect(await screen.findByText(message)).toBeInTheDocument();
  });
});

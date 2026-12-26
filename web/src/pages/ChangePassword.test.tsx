import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import userEvent from "@testing-library/user-event";
import { notifications } from "@mantine/notifications";
import { useLocation } from "react-router-dom";
import { clearSession, getToken, persistSession } from "../api/session";
import { loginResponse } from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { act, renderWithProviders, screen, waitFor } from "../test/render";
import { signInAsUser } from "../test/session";
import ChangePassword from "./ChangePassword";

const noContent = () => new Response(null, { status: 204 });

function stubApi(respond: () => Response | Promise<Response> = noContent) {
  const api = mockFetch([{ method: "PUT", match: "/api/v1/users/1/password", respond }]);
  vi.stubGlobal("fetch", api);
  return api;
}

function deferredApi() {
  let answer!: (response: Response) => void;
  const api = stubApi(() => new Promise<Response>((resolve) => (answer = resolve)));
  return { api, answer: (response: Response) => act(async () => answer(response)) };
}

function LocationProbe() {
  return <p>at {useLocation().pathname}</p>;
}

const renderPage = () =>
  renderWithProviders(
    <>
      <ChangePassword />
      <LocationProbe />
    </>,
    { route: "/change-password" },
  );

const currentField = () => screen.getByLabelText(/^Current password/);
const newField = () => screen.getByLabelText(/^New password/, { selector: "input" });
const confirmField = () => screen.getByLabelText(/^Confirm new password/);

async function fill(current: string, next: string, confirm = next) {
  const user = userEvent.setup();
  for (const [field, value] of [[currentField(), current], [newField(), next], [confirmField(), confirm]] as const) {
    await user.clear(field);
    if (value) await user.type(field, value);
  }
  await user.click(screen.getByRole("button", { name: "Save" }));
}

describe("ChangePassword page", () => {
  let toast: MockInstance;

  beforeEach(() => {
    signInAsUser();
    toast = vi.spyOn(notifications, "show").mockReturnValue("id");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    toast.mockRestore();
  });

  test("says up front that it signs the user out", () => {
    renderPage();
    expect(screen.getByText("A new password signs you out on every device.")).toBeInTheDocument();
  });

  test("sends both passwords, then ends the session and returns to sign-in", async () => {
    const api = stubApi();
    renderPage();
    await fill("old-password-1", "new-password-42");

    expect(await screen.findByText("at /login")).toBeInTheDocument();
    expect(JSON.parse(api.mock.calls[0][1]!.body as string)).toEqual({
      password: "new-password-42",
      currentPassword: "old-password-1",
    });
    expect(getToken()).toBeNull();
    expect(currentField()).toHaveValue("");
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Password changed. Sign in again on each device." }),
    );
  });

  test("a wrong current password is an error on that field, and keeps the session", async () => {
    stubApi(() => jsonResponse(403, { title: "Forbidden", status: 403 }));
    renderPage();
    await fill("wrong-old-1", "new-password-42");
    await waitFor(() => expect(currentField()).toHaveAccessibleDescription("The current password is incorrect."));
    expect(currentField()).toHaveAttribute("aria-invalid", "true");
    expect(getToken()).toBe("token-1");
  });

  test.each([
    ["a 400", () => jsonResponse(400, { title: "Bad Request", status: 400 }), "Change failed (400)"],
    ["a lost connection", () => Promise.reject(new TypeError("offline")), "Change failed. Check your connection and try again."],
  ])("%s is shown above the button", async (_name, respond, message) => {
    stubApi(respond);
    renderPage();
    await fill("old-password-1", "new-password-42");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  test("client-side validation: current password, length and mismatch", async () => {
    const api = stubApi();
    renderPage();
    await fill("", "short");
    expect(await screen.findByText("Enter your current password")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 10 characters")).toBeInTheDocument();
    await fill("old-password-1", "new-password-42", "different-42");
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  test("leaves alone a sign-in that took over while the request was in flight", async () => {
    const { api, answer } = deferredApi();
    renderPage();
    await fill("old-password-1", "new-password-42");
    await waitFor(() => expect(api).toHaveBeenCalled());

    persistSession(loginResponse({ token: "token-2", sessionId: "session-2" }));
    await answer(noContent());

    expect(getToken()).toBe("token-2");
    expect(screen.getByText("at /change-password")).toBeInTheDocument();
    expect(toast).not.toHaveBeenCalled();
  });

  test("still returns to sign-in when the revoked session was noticed first", async () => {
    const { api, answer } = deferredApi();
    renderPage();
    await fill("old-password-1", "new-password-42");
    await waitFor(() => expect(api).toHaveBeenCalled());

    clearSession();
    await answer(noContent());

    expect(screen.getByText("at /login")).toBeInTheDocument();
    expect(toast).toHaveBeenCalled();
  });

  test("does nothing without a sign-in", async () => {
    const api = stubApi();
    renderPage();
    clearSession();
    await fill("old-password-1", "new-password-42");
    expect(api).not.toHaveBeenCalled();
  });
});

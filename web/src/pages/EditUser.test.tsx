import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import userEvent from "@testing-library/user-event";
import { notifications } from "@mantine/notifications";
import { Route, Routes } from "react-router-dom";
import type { UserResponse } from "../api/users";
import i18n from "../i18n";
import { userResponse } from "../test/fixtures";
import { jsonResponse, mockFetch, type MockRoute } from "../test/http";
import { renderWithProviders, screen, waitFor } from "../test/render";
import { signInAsAdmin, signInAsUser } from "../test/session";
import EditUser from "./EditUser";

const BOB = userResponse({ id: 7, name: "Bob Basic", email: "bob@aleph.local", roles: [] });
const BOSS = userResponse({ id: 7, name: "Boss", email: "boss@aleph.local", roles: ["ADMIN"] });
const SELF = userResponse({ id: 1, name: "Alice Admin", email: "alice@aleph.local", roles: ["ADMIN"] });

const noContent = () => new Response(null, { status: 204 });
const problem =
  (status: number, type?: string, detail?: string) =>
  () =>
    jsonResponse(status, { title: "x", status, type, detail });
const EMAIL_TAKEN = "urn:aleph:problem:email-taken";
const LAST_ADMINISTRATOR = "urn:aleph:problem:last-administrator";

function stubApi(stored: UserResponse, put: () => Response = noContent, extra: MockRoute[] = []) {
  const api = mockFetch([
    ...extra,
    { match: `/api/v1/users/${stored.id}`, respond: () => jsonResponse(200, stored) },
    { method: "PUT", match: `/api/v1/users/${stored.id}`, respond: put },
    { method: "PUT", match: `/api/v1/users/${stored.id}/language`, respond: noContent },
  ]);
  vi.stubGlobal("fetch", api);
  return api;
}

const puts = (api: ReturnType<typeof stubApi>) =>
  api.mock.calls.filter(([, init]) => init?.method === "PUT").map(([url, init]) => [url, JSON.parse(init!.body as string)]);

function renderPage(id: number | string = 7) {
  return renderWithProviders(
    <Routes>
      <Route path="/users/:id/edit" element={<EditUser />} />
      <Route path="/users" element={<p>user list</p>} />
      <Route path="/" element={<p>home page</p>} />
    </Routes>,
    { route: `/users/${id}/edit` },
  );
}

const nameField = () => screen.findByRole("textbox", { name: "Name" });
const emailField = () => screen.getByRole("textbox", { name: "Email" });
const save = () => userEvent.click(screen.getByRole("button", { name: "Save" }));
const toggleAdmin = () => userEvent.click(screen.getByRole("checkbox", { name: "Administrator" }));

async function pickPolish() {
  await userEvent.click(screen.getByRole("combobox", { name: "Language" }));
  await userEvent.click(await screen.findByRole("option", { name: "Polski" }));
}

async function changeEmail(value: string) {
  await userEvent.clear(emailField());
  await userEvent.type(emailField(), value);
}

describe("EditUser page", () => {
  let toast: MockInstance;

  beforeEach(() => {
    signInAsAdmin();
    toast = vi.spyOn(notifications, "show").mockReturnValue("id");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    toast.mockRestore();
  });

  test("a regular user is sent home without a request", () => {
    signInAsUser();
    const api = stubApi(BOB);
    renderPage();
    expect(screen.getByText("home page")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  test.each(["abc", "-1", "1.5"])("the id %s goes back to the list without a request", (id) => {
    const api = stubApi(BOB);
    renderPage(id);
    expect(screen.getByText("user list")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  test("pre-fills the form, PUTs the whole user and goes back to the list", async () => {
    const api = stubApi(BOB);
    renderPage();
    const name = await nameField();
    expect(name).toHaveValue("Bob Basic");

    await userEvent.clear(name);
    await userEvent.type(name, "Bob Promoted");
    await toggleAdmin();
    await save();

    expect(await screen.findByText("user list")).toBeInTheDocument();
    expect(puts(api)).toEqual([["/api/v1/users/7", { name: "Bob Promoted", email: "bob@aleph.local", roles: ["ADMIN"] }]]);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message: "User updated" }));
  });

  test("another account's new language is saved after the update, without switching the UI", async () => {
    const api = stubApi(BOB);
    renderPage();
    await nameField();
    await pickPolish();
    await save();

    expect(await screen.findByText("user list")).toBeInTheDocument();
    expect(puts(api).map(([url]) => url)).toEqual(["/api/v1/users/7", "/api/v1/users/7/language"]);
    expect(i18n.resolvedLanguage).toBe("en");
  });

  test("one's own new language applies at once", async () => {
    const api = stubApi(SELF);
    renderPage(1);
    await nameField();
    await pickPolish();
    await save();

    await waitFor(() => expect(i18n.resolvedLanguage).toBe("pl"));
    expect(puts(api).map(([url]) => url)).toEqual(["/api/v1/users/1", "/api/v1/users/1/language"]);
  });

  test("when the update will end one's own session, the language goes first", async () => {
    const api = stubApi(SELF);
    renderPage(1);
    await nameField();
    await pickPolish();
    // The labels are Polish only after the save, so the fields are still found in English.
    await changeEmail("alice@example.org");
    await save();

    await waitFor(() => expect(puts(api)).toHaveLength(2));
    expect(puts(api).map(([url]) => url)).toEqual(["/api/v1/users/1/language", "/api/v1/users/1"]);
  });

  test("an administrator can demote themself", async () => {
    const api = stubApi(SELF);
    renderPage(1);
    await nameField();
    await toggleAdmin();
    await save();

    expect(await screen.findByText("user list")).toBeInTheDocument();
    expect(puts(api)).toEqual([["/api/v1/users/1", { name: "Alice Admin", email: "alice@aleph.local", roles: [] }]]);
  });

  test.each([
    ["a demotion", false, undefined],
    ["a demotion with an address change, whatever the detail says", true, "Email in use"],
  ])("last-administrator after %s is explained above the buttons", async (_name, readdress, detail) => {
    stubApi(BOSS, problem(409, LAST_ADMINISTRATOR, detail));
    renderPage();
    await nameField();
    await toggleAdmin();
    if (readdress) await changeEmail("boss@example.org");
    await save();
    expect(await screen.findByRole("alert")).toHaveTextContent("The last active administrator cannot be demoted.");
    expect(emailField()).not.toHaveAttribute("aria-invalid", "true");
  });

  test.each([
    ["an address change", BOB, false, undefined],
    ["a demotion with an address change, whatever the detail says", BOSS, true, "The last administrator cannot be demoted"],
  ])("email-taken after %s is an error on the email field", async (_name, stored, demote, detail) => {
    stubApi(stored, problem(409, EMAIL_TAKEN, detail));
    renderPage();
    await nameField();
    if (demote) await toggleAdmin();
    await changeEmail("taken@aleph.local");
    await save();
    await waitFor(() => expect(emailField()).toHaveAccessibleDescription("This email is already used by another account."));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("a 409 of no known type claims neither conflict", async () => {
    stubApi(BOSS, problem(409, undefined, "The last administrator cannot be demoted"));
    renderPage();
    await nameField();
    await toggleAdmin();
    await save();
    expect(await screen.findByRole("alert")).toHaveTextContent("Save failed (409)");
    expect(emailField()).not.toHaveAttribute("aria-invalid", "true");
  });

  test.each([
    [404, "User no longer exists."],
    [500, "Save failed (500)"],
  ])("a %i on save is shown and keeps the form", async (status, message) => {
    stubApi(BOB, problem(status));
    renderPage();
    await nameField();
    await save();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(toast).not.toHaveBeenCalled();
  });

  test.each([
    [404, "User not found."],
    [500, "Load failed (500)"],
  ])("a %i on load shows the failure with a way back", async (status, message) => {
    stubApi(BOB, noContent, [{ match: "/api/v1/users/7", respond: problem(status) }]);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("link", { name: "Back to users" })).toHaveAttribute("href", "/users");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});

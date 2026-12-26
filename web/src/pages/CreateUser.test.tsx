import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { persistSession } from "../api/session";
import { loginResponse, userResponse } from "../test/fixtures";
import { jsonResponse, mockFetch, type MockRoute } from "../test/http";
import { act, footerClose, renderWithProviders, screen, waitFor, within } from "../test/render";
import { signInAsAdmin, signInAsUser } from "../test/session";
import CreateUser from "./CreateUser";

const post = (respond: () => Response | Promise<Response>): MockRoute => ({ method: "POST", match: "/api/v1/users", respond });
const created = () => jsonResponse(201, userResponse({ id: 9 }));

function stubApi(...routes: MockRoute[]) {
  const api = mockFetch(routes);
  vi.stubGlobal("fetch", api);
  return api;
}

const postedBody = (api: ReturnType<typeof stubApi>) =>
  JSON.parse(api.mock.calls[0][1]!.body as string) as { password: string; roles: string[] };

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/users/new" element={<CreateUser />} />
      <Route path="/users" element={<p>user list</p>} />
      <Route path="/" element={<p>home page</p>} />
    </Routes>,
    { route: "/users/new" },
  );
}

async function fillAndSubmit(admin = false) {
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: "Name" }), " Bob ");
  await user.type(screen.getByRole("textbox", { name: "Email" }), "Bob@Aleph.Local");
  if (admin) await user.click(screen.getByRole("checkbox", { name: "Administrator" }));
  await user.click(screen.getByRole("button", { name: "Create" }));
  return user;
}

describe("CreateUser page", () => {
  beforeEach(() => signInAsAdmin());

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("a regular user is sent home without a request", () => {
    signInAsUser();
    const api = stubApi();
    renderPage();
    expect(screen.getByText("home page")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  test("posts a generated password and reveals it once, masked", async () => {
    const api = stubApi(post(created));
    renderPage();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();

    const user = await fillAndSubmit();
    const dialog = await screen.findByRole("dialog", { name: "User created" });

    const body = postedBody(api);
    expect(body).toEqual({
      name: "Bob",
      email: "Bob@Aleph.Local",
      password: expect.stringMatching(/^[A-Za-z0-9_-]{16}$/),
      roles: [],
      language: "en",
    });
    expect(within(dialog).getByText(/generated password for bob@aleph\.local/)).toBeInTheDocument();
    expect(within(dialog).queryByText(body.password)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Show password" }));
    expect(within(dialog).getByText(body.password)).toBeInTheDocument();
    // A password never goes into a link, so none offers to mail it.
    expect(within(dialog).queryByRole("link")).not.toBeInTheDocument();

    await user.click(footerClose(dialog));
    expect(await screen.findByText("user list")).toBeInTheDocument();
    expect(screen.queryByText(body.password)).not.toBeInTheDocument();
  });

  test("the Administrator checkbox posts the ADMIN role", async () => {
    const api = stubApi(post(created));
    renderPage();
    await fillAndSubmit(true);
    await screen.findByRole("dialog");
    expect(postedBody(api).roles).toEqual(["ADMIN"]);
  });

  test("a duplicate email is an error on the email field", async () => {
    stubApi(post(() => jsonResponse(409, { title: "Conflict", status: 409, type: "urn:aleph:problem:email-taken" })));
    renderPage();
    await fillAndSubmit();
    const email = screen.getByRole("textbox", { name: "Email" });
    await waitFor(() => expect(email).toHaveAccessibleDescription("This email is already used by another account."));
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test.each([
    ["a 400", () => jsonResponse(400, { title: "Bad Request", status: 400 }), "Create failed (400)"],
    ["a 409 of no known type", () => jsonResponse(409, { title: "Conflict", status: 409 }), "Create failed (409)"],
    ["a lost connection", () => Promise.reject(new TypeError("offline")), "Create failed. Check your connection and try again."],
  ])("%s is shown above the buttons", async (_name, respond, message) => {
    stubApi(post(respond));
    renderPage();
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  test("client-side validation blocks an empty submission", async () => {
    const api = stubApi();
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("Name must be 1–50 characters")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  test("a password is never shown to a later sign-in than the one that asked for it", async () => {
    let answer!: (response: Response) => void;
    const api = stubApi(post(() => new Promise<Response>((resolve) => (answer = resolve))));
    renderPage();
    await fillAndSubmit();
    await waitFor(() => expect(api).toHaveBeenCalled());

    persistSession(loginResponse({ token: "token-2", sessionId: "session-2", roles: ["ADMIN"] }));
    await act(async () => answer(created()));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

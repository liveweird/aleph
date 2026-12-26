import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { loginResponse, userResponse } from "../test/fixtures";
import { jsonResponse } from "../test/http";
import { persistSession } from "./session";
import {
  changeUserPassword,
  createUser,
  deleteUser,
  getUser,
  listUsers,
  setUserLanguage,
  updateUser,
} from "./users";

describe("users API", () => {
  const apiMock = vi.fn();
  const lastCall = () => apiMock.mock.calls.at(-1) as [string, RequestInit];
  const sent = () => JSON.parse(lastCall()[1].body as string) as unknown;
  const noContent = () => apiMock.mockResolvedValue(new Response(null, { status: 204 }));

  beforeEach(() => {
    apiMock.mockReset();
    vi.stubGlobal("fetch", apiMock);
    persistSession(loginResponse());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("listUsers assembles the full query string and leaves absent filters out", async () => {
    apiMock.mockImplementation(async () => jsonResponse(200, { items: [], page: 1, pageSize: 20, total: 0 }));
    await listUsers({ page: 3, pageSize: 40, sort: "-email", name: "ali", email: "a b", role: "ADMIN" });
    expect(lastCall()[0]).toBe("/api/v1/users?page=3&pageSize=40&sort=-email&name=ali&email=a+b&role=ADMIN");

    await listUsers({ page: 1, pageSize: 20, name: "" });
    expect(lastCall()[0]).toBe("/api/v1/users?page=1&pageSize=20");
  });

  test("getUser and createUser answer with the account", async () => {
    apiMock.mockImplementation(async () => jsonResponse(200, userResponse()));
    await expect(getUser(7)).resolves.toMatchObject({ id: 7 });
    expect(lastCall()[0]).toBe("/api/v1/users/7");

    const body = { name: "Bob", email: "bob@aleph.local", password: "p".repeat(16), roles: [] };
    await expect(createUser(body)).resolves.toMatchObject({ id: 7 });
    expect(lastCall()[0]).toBe("/api/v1/users");
    expect(lastCall()[1].method).toBe("POST");
    expect(sent()).toEqual(body);
  });

  test.each([
    ["updateUser", () => updateUser(2, { name: "B", email: "b@x.io", roles: ["ADMIN"] }), "PUT", "/api/v1/users/2",
      { name: "B", email: "b@x.io", roles: ["ADMIN"] }],
    ["setUserLanguage", () => setUserLanguage(2, "pl"), "PUT", "/api/v1/users/2/language", { language: "pl" }],
    ["changeUserPassword", () => changeUserPassword(2, { password: "new-password-1", currentPassword: "old" }), "PUT",
      "/api/v1/users/2/password", { password: "new-password-1", currentPassword: "old" }],
  ])("%s sends its body", async (_name, call, method, url, body) => {
    noContent();
    await call();
    expect(lastCall()[0]).toBe(url);
    expect(lastCall()[1].method).toBe(method);
    expect(sent()).toEqual(body);
  });

  test("deleteUser DELETEs the account", async () => {
    noContent();
    await deleteUser(2);
    expect(lastCall()[0]).toBe("/api/v1/users/2");
    expect(lastCall()[1].method).toBe("DELETE");
  });
});

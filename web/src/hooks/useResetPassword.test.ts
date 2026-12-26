import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { persistSession } from "../api/session";
import { loginResponse, userResponse } from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { signInAsAdmin } from "../test/session";
import { useResetPassword } from "./useResetPassword";

const BOB = userResponse({ id: 2, name: "Bob Basic", email: "bob@aleph.local", roles: [] });
const PUT = { method: "PUT", match: "/api/v1/users/2/password" };
const noContent = () => new Response(null, { status: 204 });

function stubApi(respond: () => Response | Promise<Response>) {
  const api = mockFetch([{ ...PUT, respond }]);
  vi.stubGlobal("fetch", api);
  return api;
}

function armed() {
  const hook = renderHook(() => useResetPassword());
  act(() => hook.result.current.request(BOB));
  return hook.result;
}

describe("useResetPassword", () => {
  beforeEach(() => signInAsAdmin());

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("confirm sends a generated password without a current one, and reveals it until closed", async () => {
    const api = stubApi(noContent);
    const result = armed();
    await act(() => result.current.confirm());

    const body = JSON.parse(api.mock.calls[0][1]!.body as string) as { password: string };
    expect(body).toEqual({ password: expect.stringMatching(/^[A-Za-z0-9_-]{16}$/) });
    expect(result.current.revealed).toEqual({ email: "bob@aleph.local", password: body.password });
    expect(result.current.target).toBeNull();
    expect(result.current.pending).toBe(false);

    act(() => result.current.closeReveal());
    expect(result.current.revealed).toBeNull();
  });

  test.each([
    ["a refusal", () => jsonResponse(500, { title: "boom", status: 500 }), "Reset failed (500)"],
    ["a lost connection", () => Promise.reject(new TypeError("offline")), "Reset failed. Check your connection and try again."],
  ])("%s keeps the confirmation open with the reason", async (_name, respond, message) => {
    stubApi(respond);
    const result = armed();
    await act(() => result.current.confirm());

    expect(result.current.error).toBe(message);
    expect(result.current.target).toEqual(BOB);
    expect(result.current.revealed).toBeNull();
    expect(result.current.pending).toBe(false);

    act(() => result.current.cancel());
    expect(result.current.target).toBeNull();
  });

  test("cancel waits for a request in flight", async () => {
    let answer!: (response: Response) => void;
    stubApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    const result = armed();
    let done!: Promise<void>;
    act(() => {
      done = result.current.confirm();
    });

    expect(result.current.pending).toBe(true);
    act(() => result.current.cancel());
    expect(result.current.target).toEqual(BOB);

    await act(async () => {
      answer(noContent());
      await done;
    });
    expect(result.current.target).toBeNull();
  });

  test("a password is never revealed to a later sign-in than the one that asked for it", async () => {
    let answer!: (response: Response) => void;
    stubApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    const result = armed();
    let done!: Promise<void>;
    act(() => {
      done = result.current.confirm();
    });

    persistSession(loginResponse({ token: "token-2", sessionId: "session-2", roles: ["ADMIN"] }));
    await act(async () => {
      answer(noContent());
      await done;
    });

    expect(result.current.revealed).toBeNull();
    expect(result.current.target).toBeNull();
  });

  test("confirm without a target does nothing", async () => {
    const api = stubApi(noContent);
    const { result } = renderHook(() => useResetPassword());
    await act(() => result.current.confirm());
    expect(api).not.toHaveBeenCalled();
  });
});

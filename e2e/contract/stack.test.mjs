// The running stack outside the contract: health checks and the web app served beside the API.
import assert from "node:assert/strict";
import { request } from "node:http";
import { connect } from "node:net";
import { networkInterfaces } from "node:os";
import test from "node:test";
import { BASE_URL, newEmail, newPassword } from "./support.mjs";

/** @param {string} path */
const get = (path) => fetch(new URL(path, BASE_URL), { signal: AbortSignal.timeout(10_000) });

test("/healthz answers 200", async () => {
  assert.equal((await get("/healthz")).status, 200);
});

test("/readyz answers 200: the database is reachable and its schema is up to date", async () => {
  assert.equal((await get("/readyz")).status, 200);
});

test("the web app is served at the root and at a page address", async () => {
  for (const path of ["/", "/users"]) {
    const answer = await get(path);
    assert.equal(answer.status, 200, path);
    assert.match(answer.headers.get("content-type") ?? "", /^text\/html/, path);
    assert.match(await answer.text(), /<title>Aleph<\/title>/, path);
  }
});

test("an unknown API path is a problem, never the web app", async () => {
  const answer = await get("/api/v1/no-such-resource");
  assert.equal(answer.status, 404);
  assert.match(answer.headers.get("content-type") ?? "", /^application\/problem\+json/);
});

const PORT = Number(new URL(BASE_URL).port);

/**
 * A request with headers that `fetch` will not send, such as `Host`.
 *
 * @param {string} path
 * @param {{ method?: string, address?: string, headers?: Record<string, string>, body?: string }} [options]
 * @returns {Promise<{ status: number, headers: import("node:http").IncomingHttpHeaders, body: string }>}
 */
function send(path, { method = "GET", address = "127.0.0.1", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const options = { host: address, port: PORT, path, method, headers, timeout: 10_000 };
    const outgoing = request(options, (answer) => {
      let text = "";
      answer.on("data", (chunk) => (text += chunk));
      answer.on("end", () => resolve({ status: answer.statusCode ?? 0, headers: answer.headers, body: text }));
    });
    outgoing.on("error", reject);
    outgoing.on("timeout", () => outgoing.destroy(new Error(`${method} ${path} timed out`)));
    outgoing.end(body);
  });
}

/**
 * The status line of a request written byte for byte.
 *
 * @param {string} text
 * @returns {Promise<string>}
 */
function raw(text) {
  return new Promise((resolve, reject) => {
    let got = "";
    const socket = connect(PORT, "127.0.0.1", () => socket.write(text));
    socket.setTimeout(10_000, () => socket.destroy(new Error("no answer")));
    socket.on("data", (chunk) => (got += chunk));
    socket.on("error", reject);
    socket.on("close", () => resolve(got.split("\r\n")[0] ?? ""));
  });
}

/** A sign-in for an account that does not exist: 401 when the request is let through. */
const signInAttempt = (/** @type {Record<string, string>} */ headers) =>
  send("/api/v1/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ email: newEmail(), password: newPassword() }),
  });

/**
 * @param {Awaited<ReturnType<typeof send>>} answer
 * @param {number} status
 * @param {string} what
 */
function assertProblem(answer, status, what) {
  assert.equal(answer.status, status, what);
  assert.match(answer.headers["content-type"] ?? "", /^application\/problem\+json/, what);
  assert.equal(JSON.parse(answer.body).status, status, what);
}

test("only this machine's names and the configured one are served, so a rebound name reaches nothing", async () => {
  for (const host of ["127.0.0.1", `localhost:${PORT}`, "LOCALHOST.", "[::1]:8098", "aleph.example"]) {
    assert.equal((await send("/healthz", { headers: { Host: host } })).status, 200, host);
  }
  for (const path of ["/", "/healthz", "/api/v1/users"]) {
    for (const host of ["evil.example", `127.0.0.1.evil.example:${PORT}`]) {
      assertProblem(await send(path, { headers: { Host: host } }), 421, `${host} ${path}`);
    }
  }
});

test("a request without a Host, or with two, is refused", async () => {
  assert.match(await raw("GET /healthz HTTP/1.0\r\n\r\n"), / 421\b/);
  assert.match(await raw("GET /healthz HTTP/1.1\r\nConnection: close\r\n\r\n"), / 400\b/);
  const twice = "GET /healthz HTTP/1.1\r\nHost: localhost\r\nHost: evil.example\r\nConnection: close\r\n\r\n";
  assert.match(await raw(twice), / 400\b/);
});

test("a request from another site is 403, one from the app's own pages is not", async () => {
  /** @type {Record<string, string>[]} */
  const foreign = [{ "Sec-Fetch-Site": "cross-site" }, { Origin: "http://evil.example" }, { Origin: "null" }];
  for (const headers of foreign) assertProblem(await signInAttempt(headers), 403, JSON.stringify(headers));
  const own = { Origin: BASE_URL, "Sec-Fetch-Site": "same-origin" };
  assert.equal((await signInAttempt(own)).status, 401);
});

test("an API body that does not say it is JSON is 415", async () => {
  for (const type of ["text/plain", "application/x-www-form-urlencoded"]) {
    assertProblem(await signInAttempt({ "Content-Type": type }), 415, type);
  }
  assert.equal((await signInAttempt({ "Content-Type": "application/json; charset=utf-8" })).status, 401);
});

test("API answers are not cached, and other sites cannot read or frame them", async () => {
  const { headers } = await signInAttempt({});
  assert.equal(headers["cache-control"], "no-store");
  assert.equal(headers["cross-origin-opener-policy"], "same-origin");
  assert.equal(headers["cross-origin-resource-policy"], "same-origin");
});

// The runner shares the stack's network namespace, so its own address there is the one another
// container on the bridge would use.
test("on the stack's network address the API answers and the database does not", async () => {
  const address = Object.values(networkInterfaces())
    .flat()
    .find((entry) => entry?.family === "IPv4" && !entry.internal)?.address;
  assert.ok(address, "the stack has a network address");
  assert.equal((await send("/healthz", { address, headers: { Host: "localhost" } })).status, 200);
  const refused = await new Promise((resolve) => {
    const socket = connect(5432, address);
    socket.setTimeout(5_000, () => resolve("timeout"));
    socket.on("connect", () => resolve("connected"));
    socket.on("error", (error) => resolve("code" in error ? error.code : error.message));
    socket.on("close", () => socket.destroy());
  });
  assert.equal(refused, "ECONNREFUSED");
});

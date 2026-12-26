// The running stack outside the contract: health checks and the web app served beside the API.
import assert from "node:assert/strict";
import test from "node:test";
import { BASE_URL } from "./support.mjs";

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

// The journeys pass only while their watcher sees nothing, so it has to be shown to see: a page
// that logs, throws, breaks its Content Security Policy and is refused a request.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { chromium } from "@playwright/test";
import { createWatch } from "../tests/watch.ts";

const PAGE = `<!doctype html><link rel="icon" href="data:,"><script src="/page.js"></script><script>1</script>`;
const SCRIPT = `console.error("something broke");
  fetch("/refused");
  setTimeout(() => { throw new Error("thrown"); });`;

const server = createServer((request, response) => {
  if (request.url === "/page.js") return response.writeHead(200, { "Content-Type": "text/javascript" }).end(SCRIPT);
  if (request.url === "/refused") return response.writeHead(401).end();
  response.writeHead(200, { "Content-Type": "text/html", "Content-Security-Policy": "script-src 'self'" }).end(PAGE);
});

/** @param {(watch: ReturnType<typeof createWatch>) => void} prepare */
async function watched(prepare) {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const watch = createWatch();
  prepare(watch);
  await watch.observe(context);
  const page = await context.newPage();
  const { port } = /** @type {import("node:net").AddressInfo} */ (server.address());
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
  await browser.close();
  return watch.report();
}

test("the watcher reports what a page does wrong, and only that", async (t) => {
  await new Promise((listening) => server.listen(0, "127.0.0.1", () => listening(undefined)));
  t.after(() => server.close());

  const all = (await watched(() => {})).join("\n");
  assert.match(all, /console error: something broke/);
  assert.match(all, /console error: 401 from \/refused/);
  assert.match(all, /uncaught error: thrown/);
  assert.match(all, /CSP violation: script-src\S* refused inline/);

  const allowed = await watched((watch) => watch.expectFailure(401, "/refused"));
  assert.ok(!allowed.some((line) => line.includes("/refused")), "an expected refusal is not a problem");
  const absent = await watched((watch) => watch.expectFailure(409, "/never-asked"));
  assert.ok(absent.includes("expected a 409 from /never-asked, none came"));
});

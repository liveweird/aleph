/**
 * Runs the contract tests, then fails when a declared (operation, status) pair was never exercised.
 * Operations listed as pending are left out, and fail the run if a test exercised one.
 * Node runs each test file in its own process, so the pairs travel through a file.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { declaredPairs, loadPending, loadSpec, missingPairs, pendingExercised } from "./conformance.mjs";

const here = new URL("./", import.meta.url);
const results = new URL("../test-results/", here);
const log = fileURLToPath(new URL("contract-coverage.log", results));
mkdirSync(results, { recursive: true });
writeFileSync(log, "");

const files = readdirSync(here)
  .filter((name) => name.endsWith(".test.mjs"))
  .map((name) => fileURLToPath(new URL(name, here)));
const tests = spawnSync(process.execPath, ["--test", ...files], {
  stdio: "inherit",
  env: { ...process.env, CONTRACT_COVERAGE_FILE: log },
});

const spec = loadSpec();
const pending = loadPending();
const exercised = readFileSync(log, "utf8").split("\n");
const missing = missingPairs(spec, exercised, pending);
const stale = pendingExercised(exercised, pending);
const declared = declaredPairs(spec, pending).length;
if (missing.length > 0) {
  console.error(`\nContract coverage: ${missing.length} of ${declared} declared (operation, status) pairs were not exercised:`);
  console.error(missing.map((pair) => `  - ${pair}`).join("\n"));
} else {
  console.log(`\nContract coverage: all ${declared} declared (operation, status) pairs were exercised.`);
}
if (stale.length > 0) {
  console.error("\nListed in openapi/pending-operations.json as not served, yet exercised:");
  console.error(stale.map((pair) => `  - ${pair}`).join("\n"));
}
if (pending.length > 0) console.log(`Left out as pending: ${pending.length} operations.`);
process.exitCode = tests.status === 0 && missing.length === 0 && stale.length === 0 ? 0 : 1;

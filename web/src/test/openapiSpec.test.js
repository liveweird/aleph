// @vitest-environment node
// Static sanity checks on the OpenAPI spec itself — no server boot. Ported from Toadie's
// OpenApiSpecTest: they pin the structural invariants that conformance checking relies on.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { parseDocument } from "yaml";

const raw = readFileSync(fileURLToPath(new URL("../../../openapi/documentation.yaml", import.meta.url)), "utf8");
const document = parseDocument(raw);
const spec = document.toJS();

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const operations = Object.entries(spec.paths).flatMap(([path, item]) =>
  METHODS.filter((method) => item[method]).map((method) => ({
    name: `${method.toUpperCase()} ${path}`,
    operation: item[method],
    statuses: Object.keys(item[method].responses ?? {}),
  })),
);

function references(node) {
  if (node === null || typeof node !== "object") return [];
  return Object.entries(node).flatMap(([key, value]) => (key === "$ref" ? [value] : references(value)));
}

function resolves(reference) {
  if (!reference.startsWith("#/")) return false;
  return reference.slice(2).split("/").reduce((node, key) => node?.[key], spec) !== undefined;
}

describe("OpenAPI spec", () => {
  test("parses with no parser messages and no dangling reference", () => {
    expect([...document.errors, ...document.warnings]).toEqual([]);
    expect(references(spec).filter((reference) => !resolves(reference))).toEqual([]);
  });

  test("honestly declares the dialect validated by our tools", () => {
    expect(raw.split("\n", 1)[0]).toBe("openapi: 3.0.3");
    expect(spec.openapi).toBe("3.0.3");
  });

  // A 3.1 upgrade must migrate the schemas and both consumers together, never just the label.
  test("uses only 3.0-compatible constructs", () => {
    const offenders = [
      /type:\s*\[/,
      /\bconst:/,
      /\bprefixItems:/,
      /-\s+['"]?null['"]?\s*$/m,
      /\bpatternProperties:/,
      /\bunevaluated(Properties|Items):/,
      /\bjsonSchemaDialect:/,
      /^webhooks:/m,
    ].flatMap((pattern) => raw.match(pattern)?.[0] ?? []);
    expect(offenders, "documentation.yaml declares OpenAPI 3.0.3: use the 3.0 idiom (e.g. nullable:)").toEqual([]);
  });

  test("keeps every path under /api/v1/", () => {
    expect(Object.keys(spec.paths).filter((path) => !path.startsWith("/api/v1/"))).toEqual([]);
  });

  test("gives every operation a unique operationId", () => {
    expect(operations.filter(({ operation }) => !operation.operationId?.trim()).map(({ name }) => name)).toEqual([]);
    const ids = operations.map(({ operation }) => operation.operationId);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  test("declares a success status and a 500 on every operation", () => {
    const violations = operations.flatMap(({ name, statuses }) => {
      if (!statuses.some((status) => /^[23]/.test(status))) return [`${name} declares no 2xx/3xx response`];
      return statuses.includes("500") ? [] : [`${name} declares no 500 response`];
    });
    expect(violations).toEqual([]);
  });

  test("declares a 401 on every secured operation", () => {
    // No `security` on the operation inherits the global bearerAuth; `security: []` (login) is exempt.
    const violations = operations
      .filter(({ operation }) => (operation.security ?? spec.security).length > 0)
      .filter(({ statuses }) => !statuses.includes("401"))
      .map(({ name }) => `${name} is secured but declares no 401`);
    expect(violations).toEqual([]);
  });

  test("has no path templates that differ only in parameter names", () => {
    const shapes = Object.keys(spec.paths).map((path) => path.replace(/\{[^}]+\}/g, "{}"));
    expect(shapes.filter((shape, index) => shapes.indexOf(shape) !== index)).toEqual([]);
  });
});

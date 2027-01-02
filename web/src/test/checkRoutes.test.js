// The route drift check (web/scripts/check-routes.mjs): the real contract against a route table
// that matches it, then one fixture for every kind of mismatch.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, test } from "vitest";
import { parse } from "yaml";
import { compareRoutes } from "../../scripts/check-routes.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const spec = parse(readFileSync(at("../../../openapi/documentation.yaml"), "utf8"));
const script = at("../../scripts/check-routes.mjs");
const pendingList = at("../../../openapi/pending-operations.json");
/** The operations the contract declares and the server does not serve yet. */
const pending = existsSync(pendingList) ? JSON.parse(readFileSync(pendingList, "utf8")) : [];

const route = (operationId, method, path, status, access) => ({ operationId, method, path, status, access });
const table = () => [
  route("login", "POST", "/api/v1/login", 200, "Public"),
  route("logout", "POST", "/api/v1/logout", 204, "Authenticated"),
  route("listUsers", "GET", "/api/v1/users", 200, "Admin"),
  route("createUser", "POST", "/api/v1/users", 201, "Admin"),
  route("getUser", "GET", "/api/v1/users/{id}", 200, "SelfOrAdmin"),
  route("updateUser", "PUT", "/api/v1/users/{id}", 204, "Admin"),
  route("deleteUser", "DELETE", "/api/v1/users/{id}", 204, "Admin"),
  route("setUserLanguage", "PUT", "/api/v1/users/{id}/language", 204, "SelfOrAdmin"),
  route("changeUserPassword", "PUT", "/api/v1/users/{id}/password", 204, "SelfOrAdmin"),
  route("listRepositoryCandidates", "GET", "/api/v1/repository-candidates", 200, "Admin"),
  route("listRepositories", "GET", "/api/v1/repositories", 200, "Authenticated"),
  route("createRepository", "POST", "/api/v1/repositories", 201, "Admin"),
  route("getRepository", "GET", "/api/v1/repositories/{id}", 200, "Authenticated"),
  route("updateRepository", "PUT", "/api/v1/repositories/{id}", 204, "Admin"),
  route("deleteRepository", "DELETE", "/api/v1/repositories/{id}", 204, "Admin"),
  route("setRepositorySourceControl", "PUT", "/api/v1/repositories/{id}/source-control", 204, "Admin"),
  route("listIndexJobs", "GET", "/api/v1/repositories/{id}/index-jobs", 200, "Authenticated"),
  route("requestIndexJob", "POST", "/api/v1/repositories/{id}/index-jobs", 202, "Admin"),
  route("getIndexJob", "GET", "/api/v1/index-jobs/{id}", 200, "Authenticated"),
  route("cancelIndexJob", "POST", "/api/v1/index-jobs/{id}/cancel", 202, "Admin"),
  route("getRevision", "GET", "/api/v1/revisions/{id}", 200, "Authenticated"),
  route("listRevisionFiles", "GET", "/api/v1/revisions/{id}/files", 200, "Authenticated"),
  route("listKinds", "GET", "/api/v1/kinds", 200, "Authenticated"),
  route("listElements", "GET", "/api/v1/revisions/{id}/elements", 200, "Authenticated"),
  route("getElement", "GET", "/api/v1/revisions/{id}/elements/{elementId}", 200, "Authenticated"),
  route("locateElement", "POST", "/api/v1/revisions/{id}/elements/locate", 200, "Authenticated"),
  route("getGraph", "GET", "/api/v1/revisions/{id}/graph", 200, "Authenticated"),
  route("listElementDependencies", "GET", "/api/v1/revisions/{id}/elements/{elementId}/dependencies", 200, "Authenticated"),
  route("listElementCommits", "GET", "/api/v1/revisions/{id}/elements/{elementId}/commits", 200, "Authenticated"),
  route("getElementReach", "GET", "/api/v1/revisions/{id}/elements/{elementId}/reach", 200, "Authenticated"),
  route("getCodeMap", "GET", "/api/v1/revisions/{id}/code-map", 200, "Authenticated"),
  route("getFileGroups", "GET", "/api/v1/revisions/{id}/file-groups", 200, "Authenticated"),
  route("getTables", "GET", "/api/v1/revisions/{id}/tables", 200, "Authenticated"),
  route("getTableUses", "GET", "/api/v1/revisions/{id}/elements/{elementId}/table-uses", 200, "Authenticated"),
  route("getEndpoints", "GET", "/api/v1/revisions/{id}/endpoints", 200, "Authenticated"),
  route("getEndpointWays", "GET", "/api/v1/revisions/{id}/elements/{elementId}/ways", 200, "Authenticated"),
  route("listCoChanges", "GET", "/api/v1/revisions/{id}/co-changes", 200, "Authenticated"),
  route("listCoChangeCommits", "GET", "/api/v1/revisions/{id}/co-changes/{coChangeId}/commits", 200, "Authenticated"),
  route("listDependencySites", "GET", "/api/v1/revisions/{id}/dependency-sites", 200, "Authenticated"),
  route("listUnresolvedReferences", "GET", "/api/v1/revisions/{id}/unresolved-references", 200, "Authenticated"),
  route("checkQuery", "POST", "/api/v1/query/check", 200, "Authenticated"),
  route("queryElements", "POST", "/api/v1/revisions/{id}/query/elements", 200, "Authenticated"),
  route("queryGraph", "POST", "/api/v1/revisions/{id}/query/graph", 200, "Authenticated"),
];
const allIds = table().map((entry) => entry.operationId);

/** The matching table with one entry altered. */
const altered = (id, change) => table().map((entry) => (entry.operationId === id ? { ...entry, ...change } : entry));
const without = (id) => table().filter((entry) => entry.operationId !== id);

/** The spec with one operation altered. */
function specWith(path, method, change) {
  const copy = structuredClone(spec);
  change(copy.paths[path][method]);
  return copy;
}

describe("route drift check", () => {
  test("accepts a route table that matches the contract", () => {
    expect(compareRoutes(spec, table(), pending)).toEqual([]);
  });

  test("accepts an unserved operation that is listed as pending", () => {
    expect(compareRoutes(spec, [], [...allIds, ...pending])).toEqual([]);
    expect(compareRoutes(spec, without("login"), ["login", ...pending])).toEqual([]);
  });

  test("excuses only what the pending list names", () => {
    expect(compareRoutes(spec, without("getUser"), pending)).toEqual([
      "getUser is declared in the spec but the server does not serve it.",
    ]);
  });

  test.each([
    ["an operation the server does not serve", without("getUser"), [], "getUser is declared in the spec but the server does not serve it."],
    ["a route the spec does not declare", [...table(), route("health", "GET", "/healthz", 200, "Public")], [], "health (GET /healthz) is served but the spec does not declare it."],
    ["a different method", altered("updateUser", { method: "POST" }), [], "updateUser: method is POST on the server, PUT in the spec."],
    ["a different path", altered("getUser", { path: "/api/v1/users/{userId}" }), [], "getUser: path is /api/v1/users/{userId} on the server, /api/v1/users/{id} in the spec."],
    ["a different success status", altered("createUser", { status: 200 }), [], "createUser: success status is 200 on the server, 201 in the spec."],
    ["a public route the spec secures", altered("logout", { access: "Public" }), [], "logout: access is Public on the server, but the spec declares it secured."],
    ["a secured route the spec declares public", altered("login", { access: "Authenticated" }), [], "login: access is Authenticated on the server, but the spec declares it public (security: [])."],
    ["a served operation still listed as pending", table(), ["login"], "login is served but still listed as pending: remove it from the pending list."],
    ["a pending id the spec does not declare", table(), ["refresh"], "refresh is listed as pending but the spec does not declare it."],
    ["a pending id listed twice", without("login"), ["login", "login"], "login is listed as pending twice."],
    ["a duplicated operationId", [...table(), route("login", "POST", "/api/v1/login2", 200, "Public")], [], "The server declares operationId login twice."],
    ["a duplicated method and path", [...table(), route("login2", "POST", "/api/v1/login", 200, "Public")], [], "The server declares POST /api/v1/login twice."],
    ["a lower-case method", altered("login", { method: "post" }), [], "Route table entry 0 has a method that is not upper case: post."],
    ["a status that is not a number", altered("login", { status: "200" }), [], 'Route table entry 0 has no integer "status".'],
    ["a missing field", altered("login", { path: undefined }), [], 'Route table entry 0 has no string "path".'],
    ["an unknown access level", altered("login", { access: "Anyone" }), [], "Route table entry 0 has an unknown access level: Anyone."],
    ["an entry that is not an object", [null, ...table()], [], "Route table entry 0 is not an object."],
    ["a table that is not an array", { routes: table() }, allIds, "The route table is not a JSON array."],
    ["a pending list that is not an array", table(), { login: true }, "The pending list is not a JSON array of operationIds."],
  ])("reports %s", (_case, routes, pending, expected) => {
    expect(compareRoutes(spec, routes, pending)).toContain(expected);
  });

  test("requires a 401 on a secured route", () => {
    const changed = specWith("/api/v1/logout", "post", (operation) => delete operation.responses["401"]);
    expect(compareRoutes(changed, table(), pending)).toEqual(["logout: the route is secured, so the spec must declare a 401."]);
  });

  test.each([
    ["Admin", "/api/v1/users", "get", "listUsers"],
    ["SelfOrAdmin", "/api/v1/users/{id}", "get", "getUser"],
  ])("requires a 403 on an %s route", (access, path, method, id) => {
    const changed = specWith(path, method, (operation) => delete operation.responses["403"]);
    expect(compareRoutes(changed, table(), pending)).toEqual([
      `${id}: the route is role-gated (${access}), so the spec must declare a 403.`,
    ]);
  });

  test("treats a second success status in the spec as drift", () => {
    const changed = specWith("/api/v1/logout", "post", (operation) => (operation.responses["200"] = {}));
    expect(compareRoutes(changed, table(), pending)).toEqual(["logout: success status is 204 on the server, 200, 204 in the spec."]);
  });
});

describe("check-routes command", () => {
  const directory = mkdtempSync(join(tmpdir(), "check-routes-"));
  afterAll(() => rmSync(directory, { recursive: true, force: true }));

  const file = (name, content) => {
    const path = join(directory, name);
    writeFileSync(path, JSON.stringify(content));
    return path;
  };
  const run = (routes, pendingFile, specFile = at("../../../openapi/documentation.yaml")) =>
    spawnSync(process.execPath, [script, specFile, routes, pendingFile], { encoding: "utf8" });

  test("exits 0 on a match", () => {
    const result = run(file("routes.json", table()), file("waiting.json", pending));
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain(`43 served, ${pending.length} pending`);
    expect(result.status).toBe(0);
  });

  test("exits 0 when everything declared is served and the pending list has been deleted", () => {
    const served = structuredClone(spec);
    for (const item of Object.values(served.paths)) {
      for (const [method, operation] of Object.entries(item)) {
        if (pending.includes(operation.operationId)) delete item[method];
      }
    }
    const result = run(file("routes.json", table()), join(directory, "no-pending.json"), file("served.json", served));
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("43 served, 0 pending");
    expect(result.status).toBe(0);
  });

  test("exits 1 and names each difference", () => {
    const result = run(file("drifted.json", without("logout")), file("pending.json", []));
    expect(result.stderr).toContain("logout is declared in the spec but the server does not serve it.");
    expect(result.status).toBe(1);
  });

  test("exits 1 when the server has not written a route table", () => {
    const result = run(join(directory, "absent.json"), file("pending.json", []));
    expect(result.stderr).toContain("No route table at");
    expect(result.status).toBe(1);
  });
});

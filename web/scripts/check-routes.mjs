// Route drift check: the OpenAPI contract against the route table the server prints
// (`aleph-api routes`, written to build/routes.json). Both directions must match exactly, except
// for the operations listed in openapi/pending-operations.json (declared, not served yet).
//
// Usage: node scripts/check-routes.mjs [spec] [routes] [pending]
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const ACCESS_LEVELS = ["Public", "Authenticated", "Admin", "SelfOrAdmin"];
const ROLE_GATED = new Set(["Admin", "SelfOrAdmin"]);

/** The spec's operations keyed by operationId. */
function specOperations(spec) {
  const operations = new Map();
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const method of METHODS) {
      const operation = item[method];
      if (!operation) continue;
      const security = operation.security ?? spec.security ?? [];
      const statuses = Object.keys(operation.responses ?? {});
      operations.set(operation.operationId, {
        method: method.toUpperCase(),
        path,
        success: statuses.filter((status) => status.startsWith("2")),
        statuses: new Set(statuses),
        isPublic: security.length === 0,
      });
    }
  }
  return operations;
}

/** Why a route table entry is malformed, or null when it has the expected shape. */
function shapeProblem(route) {
  if (route === null || typeof route !== "object") return "is not an object";
  for (const field of ["operationId", "method", "path", "access"]) {
    if (typeof route[field] !== "string" || route[field] === "") return `has no string "${field}"`;
  }
  if (!Number.isInteger(route.status)) return 'has no integer "status"';
  if (route.method !== route.method.toUpperCase()) return `has a method that is not upper case: ${route.method}`;
  if (!ACCESS_LEVELS.includes(route.access)) return `has an unknown access level: ${route.access}`;
  return null;
}

/** The well-formed routes keyed by operationId; malformed and duplicated entries become problems. */
function indexRoutes(routes, problems) {
  const byId = new Map();
  if (!Array.isArray(routes)) {
    problems.push("The route table is not a JSON array.");
    return byId;
  }
  const endpoints = new Set();
  routes.forEach((route, index) => {
    const malformed = shapeProblem(route);
    if (malformed) {
      problems.push(`Route table entry ${index} ${malformed}.`);
      return;
    }
    const endpoint = `${route.method} ${route.path}`;
    if (byId.has(route.operationId)) problems.push(`The server declares operationId ${route.operationId} twice.`);
    if (endpoints.has(endpoint)) problems.push(`The server declares ${endpoint} twice.`);
    endpoints.add(endpoint);
    byId.set(route.operationId, route);
  });
  return byId;
}

function indexPending(pending, operations, problems) {
  if (!Array.isArray(pending) || pending.some((id) => typeof id !== "string")) {
    problems.push("The pending list is not a JSON array of operationIds.");
    return new Set();
  }
  const ids = new Set();
  for (const id of pending) {
    if (ids.has(id)) problems.push(`${id} is listed as pending twice.`);
    if (!operations.has(id)) problems.push(`${id} is listed as pending but the spec does not declare it.`);
    ids.add(id);
  }
  return ids;
}

/** How one served route differs from the operation of the same id. */
function routeProblems(id, operation, route) {
  const problems = [];
  if (route.method !== operation.method) {
    problems.push(`${id}: method is ${route.method} on the server, ${operation.method} in the spec.`);
  }
  if (route.path !== operation.path) {
    problems.push(`${id}: path is ${route.path} on the server, ${operation.path} in the spec.`);
  }
  if (operation.success.length !== 1 || operation.success[0] !== String(route.status)) {
    const declared = operation.success.join(", ") || "none";
    problems.push(`${id}: success status is ${route.status} on the server, ${declared} in the spec.`);
  }
  const isPublic = route.access === "Public";
  if (isPublic !== operation.isPublic) {
    const declared = operation.isPublic ? "public (security: [])" : "secured";
    problems.push(`${id}: access is ${route.access} on the server, but the spec declares it ${declared}.`);
  }
  if (!isPublic && !operation.statuses.has("401")) {
    problems.push(`${id}: the route is secured, so the spec must declare a 401.`);
  }
  if (ROLE_GATED.has(route.access) && !operation.statuses.has("403")) {
    problems.push(`${id}: the route is role-gated (${route.access}), so the spec must declare a 403.`);
  }
  return problems;
}

/** Every difference between the contract and the served routes, as human-readable lines. */
export function compareRoutes(spec, routes, pending) {
  const problems = [];
  const operations = specOperations(spec);
  const served = indexRoutes(routes, problems);
  const waiting = indexPending(pending, operations, problems);

  for (const [id, operation] of operations) {
    const route = served.get(id);
    if (waiting.has(id)) {
      if (route) problems.push(`${id} is served but still listed as pending: remove it from the pending list.`);
    } else if (route) {
      problems.push(...routeProblems(id, operation, route));
    } else {
      problems.push(`${id} is declared in the spec but the server does not serve it.`);
    }
  }
  for (const [id, route] of served) {
    if (!operations.has(id)) {
      problems.push(`${id} (${route.method} ${route.path}) is served but the spec does not declare it.`);
    }
  }
  return problems;
}

function main(argv) {
  const root = new URL("../../", import.meta.url);
  const at = (argument, fallback) => (argument ? resolve(argument) : fileURLToPath(new URL(fallback, root)));
  const specFile = at(argv[0], "openapi/documentation.yaml");
  const routesFile = at(argv[1], "build/routes.json");
  const pendingFile = at(argv[2], "openapi/pending-operations.json");

  if (!existsSync(routesFile)) {
    console.error(`No route table at ${routesFile}. The server writes it with \`aleph-api routes\`.`);
    process.exitCode = 1;
    return;
  }
  const spec = parse(readFileSync(specFile, "utf8"));
  const routes = JSON.parse(readFileSync(routesFile, "utf8"));
  // The pending list is deleted once every operation is served.
  const pending = existsSync(pendingFile) ? JSON.parse(readFileSync(pendingFile, "utf8")) : [];

  const problems = compareRoutes(spec, routes, pending);
  if (problems.length > 0) {
    console.error(`The server routes differ from the contract:\n${problems.map((line) => `  - ${line}`).join("\n")}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Server routes match the contract: ${routes.length} served, ${pending.length} pending.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}

// The endpoints of a small shop, as the API would answer them: one module, a tree of a few paths, an endpoint written
// twice, a path that could not be read, and three tables of which one is led to by none.
import type { Endpoints, EndpointLead, EndpointSummary, EndpointTable, EndpointWays, WayEnd, WayStep } from "../api/endpoints";

export const endpoint = (id: number, method: string, path: string, overrides: Partial<EndpointSummary> = {}): EndpointSummary => ({
  id,
  method,
  path,
  moduleId: 1,
  handlerId: 500 + id,
  handlerName: `handle${id}`,
  holderName: "ShopResource",
  fileId: 600,
  filePath: "src/ShopResource.java",
  line: 10 + id,
  test: false,
  followed: true,
  reached: 3,
  passed: 2,
  cut: false,
  ...overrides,
});

export const endpointTable = (id: number, name: string, overrides: Partial<EndpointTable> = {}): EndpointTable => ({
  id,
  name,
  holderName: `${name}Table`,
  test: false,
  ...overrides,
});

export const lead = (endpointId: number, tableId: number, access: EndpointLead["access"], possible = false): EndpointLead => ({
  endpointId,
  tableId,
  access,
  possible,
  distance: 1,
  users: 1,
});

export const USERS = 71;
const ORDERS = 72;
const AUDIT_LOG = 73;

/** The answer of a list of endpoints that were all followed and all listed. */
export const endpointsOf = (endpoints: EndpointSummary[], overrides: Partial<Endpoints> = {}): Endpoints => ({
  waysKnown: true,
  endpoints,
  tables: [endpointTable(USERS, "users"), endpointTable(ORDERS, "orders"), endpointTable(AUDIT_LOG, "audit_log")],
  leads: [],
  modules: [{ id: 1, name: "app" }],
  totalEndpoints: endpoints.length,
  truncated: false,
  ...overrides,
});

export const SHOP_ENDPOINTS: Endpoints = endpointsOf(
  [
    endpoint(1, "GET", "/users"),
    endpoint(2, "POST", "/users"),
    endpoint(3, "GET", "/users/{id}"),
    endpoint(4, "DELETE", "/users/{id}"),
    endpoint(5, "GET", "/users/{id}/orders"),
    // Written twice, each in its own place.
    endpoint(6, "GET", "/health", { line: 40 }),
    endpoint(7, "GET", "/health", { line: 44, filePath: "src/Routes.kt" }),
    endpoint(8, "ANY", "/…", { holderName: undefined, handlerName: "routes", line: 60, lineEnd: 62, filePath: "src/Routes.kt" }),
  ],
  {
    leads: [
      lead(1, USERS, "READS"),
      lead(1, ORDERS, "WRITES"),
      lead(2, USERS, "WRITES"),
      lead(3, USERS, "READS"),
      lead(3, ORDERS, "READS", true),
      lead(4, USERS, "WRITES"),
      lead(4, ORDERS, "WRITES"),
      lead(5, ORDERS, "READS"),
      lead(8, USERS, "READS", true),
    ],
  },
);

export const wayStep = (step: number, name: string, overrides: Partial<WayStep> = {}): WayStep => ({
  step,
  ...(step === 0 ? {} : { parentStep: step - 1 }),
  elementId: 800 + step,
  name,
  kind: "java.method",
  fileId: 600,
  filePath: "src/ShopResource.java",
  line: 20 + step,
  how: step === 0 ? "START" : "CALL",
  possible: false,
  ...overrides,
});

export const wayEnd = (tableId: number, access: WayEnd["access"], step: number | undefined, overrides: Partial<WayEnd> = {}): WayEnd => ({
  tableId,
  tableName: "t",
  access,
  possible: false,
  distance: 1,
  users: 1,
  ...(step === undefined ? {} : { step }),
  ...overrides,
});

export const waysAnswer = (overrides: Partial<EndpointWays> = {}): EndpointWays => ({
  waysKnown: true,
  followed: true,
  reached: 3,
  passed: 2,
  cut: false,
  steps: [],
  ends: [],
  ...overrides,
});

/** From `GET /users`: through a service into a subtype that reads users, and on, possibly, to one that writes orders. */
export const SHOP_WAYS = waysAnswer({
  steps: [
    wayStep(0, "list", { holderId: 901, holderName: "ShopResource" }),
    wayStep(1, "all", { holderId: 902, holderName: "Users" }),
    wayStep(2, "load", { holderId: 903, holderName: "StoredUsers", how: "BELOW", possible: true }),
    wayStep(3, "row", { holderId: 903, holderName: "StoredUsers", how: "INSIDE" }),
    wayStep(4, "audit", { parentStep: 1 }),
  ],
  ends: [wayEnd(71, "READS", 3, { users: 3 }), wayEnd(72, "WRITES", 4)],
});

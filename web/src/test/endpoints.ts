// The endpoints of a small shop, as the API would answer them: one module, a tree of a few paths, an endpoint written
// twice, a path that could not be read, and three tables of which one is led to by none.
import type { Endpoints, EndpointLead, EndpointSummary, EndpointTable } from "../api/endpoints";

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

/**
 * What the endpoints of the code base in `endpoints/` are and what they lead to, counted by hand from its source,
 * never copied from what Aleph answered. A change to a file there is a change here.
 *
 * The routes of Ktor are in `shop.web`: `users` and `status` each register several in one function, so that only an
 * endpoint's own lines serve it. One resource of Jakarta REST is written in Java. `GET /users` is written twice, and
 * `/orders/latest` goes through an interface with two implementations.
 */

const ROUTES = "app/src/main/kotlin/shop/web/Routes.kt";
const RESOURCE = "app/src/main/java/shop/web/InvoiceResource.java";

export const TABLE_NAMES = ["archive", "carts", "invoices", "orders", "users", "visits"];

/**
 * Each endpoint: method, path, handler, the type around it, file, first line, last line where only its own lines
 * serve it, the callables it is followed through, the types passed.
 */
export const ENDPOINTS = [
  ["GET", "/users", "users", null, ROUTES, 25, 28, 3, 2],
  ["POST", "/users", "users", null, ROUTES, 29, 31, 2, 1],
  // The method of the interface, and the two that take its place.
  ["GET", "/orders/latest", "users", null, ROUTES, 33, 35, 4, 3],
  ["GET", "/users", "status", null, ROUTES, 39, 41, 2, 1],
  ["GET", "/health", "status", null, ROUTES, 42, 44, 2, 1],
  // The path is a value of the function.
  ["GET", "/…", "status", null, ROUTES, 45, 47, 1, 0],
  ["GET", "/invoices", "latest", "InvoiceResource", RESOURCE, 15, null, 2, 1],
];

/**
 * The endpoint by its method, path and handler, the table, the access, whether only possible, the hops, and the
 * callables reached that use the table so.
 */
export const LEADS = [
  ["GET /users users", "users", "READS", false, 1, 1],
  ["GET /users users", "visits", "WRITES", false, 1, 1],
  ["POST /users users", "users", "WRITES", false, 1, 1],
  // Two are below the method that is called, so neither is sure to run.
  ["GET /orders/latest users", "orders", "READS", true, 2, 1],
  ["GET /orders/latest users", "archive", "READS", true, 2, 1],
  ["GET /users status", "users", "READS", false, 1, 1],
  ["GET /invoices latest", "invoices", "READS", false, 1, 1],
];

/** The way of `GET /orders/latest`: name, the type around it, how it is reached, whether the hop is possible. */
export const LATEST_STEPS = [
  ["users", null, "START", false],
  ["latest", "OrderSource", "CALL", false],
  ["latest", "StoredOrders", "BELOW", true],
  ["latest", "ArchivedOrders", "BELOW", true],
];

/** What `GET /health` passes on the way to no table: name, type, how. */
export const HEALTH_STEPS = [
  ["status", null, "START"],
  ["word", "Health", "CALL"],
];

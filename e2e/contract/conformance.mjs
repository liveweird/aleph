/**
 * A caller for the HTTP API that holds every answer against the OpenAPI contract: the status is
 * declared for that operation, the media type is one declared for that status, the body matches its
 * schema (a closed schema allows nothing else), and every required response header is there.
 *
 * It also records which (operation, status) pairs were answered as the contract says, so a run can
 * fail on the ones nobody exercised.
 */
import { existsSync, readFileSync } from "node:fs";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import { parse } from "yaml";

/** @typedef {Record<string, any>} Node A piece of the parsed contract. */
/** @typedef {{ method: string, path: string, responses: Record<string, Node> }} Operation */
/**
 * @typedef {object} CallOptions
 * @property {Record<string, string | number>} [params] Values for the `{...}` parts of the path.
 * @property {Record<string, string | number | (string | number)[]>} [query] A list repeats the name.
 * @property {string} [token] Sent as `Authorization: Bearer <token>`.
 * @property {unknown} [body] Sent as JSON.
 * @property {string} [rawBody] Sent as it is, labelled as JSON: for bodies that are not.
 * @property {Record<string, string>} [headers]
 * @property {number} [expect] The status this call must get.
 */
/** @typedef {{ status: number, headers: Headers, body: any }} Answer */

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
/** Every operation declares it, but a black-box test cannot provoke it. */
const UNPROVOKABLE = "500";

export class ContractViolation extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = "ContractViolation";
  }
}

/** @returns {Node} */
export function loadSpec(file = new URL("../../openapi/documentation.yaml", import.meta.url)) {
  return parse(readFileSync(file, "utf8"));
}

/**
 * @param {Node} spec
 * @returns {Map<string, Operation>} The operations, keyed by operationId.
 */
export function operationsOf(spec) {
  const operations = new Map();
  for (const [path, item] of Object.entries(/** @type {Node} */ (spec.paths ?? {}))) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation) {
        operations.set(operation.operationId, { method: method.toUpperCase(), path, responses: operation.responses });
      }
    }
  }
  return operations;
}

/**
 * @returns {string[]} The operations the contract declares and the server does not serve yet. The
 *   list is deleted once it is empty.
 */
export function loadPending(file = new URL("../../openapi/pending-operations.json", import.meta.url)) {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
}

/**
 * @param {Node} spec
 * @param {readonly string[]} [pending] Operations not served yet: nothing can exercise them.
 * @returns {string[]} Every declared pair as `operationId status`, without the 500s.
 */
export function declaredPairs(spec, pending = []) {
  return [...operationsOf(spec)]
    .filter(([id]) => !pending.includes(id))
    .flatMap(([id, operation]) =>
      Object.keys(operation.responses)
        .filter((status) => status !== UNPROVOKABLE)
        .map((status) => `${id} ${status}`),
    );
}

/**
 * @param {Node} spec
 * @param {Iterable<string>} exercised Pairs as `operationId status`.
 * @param {readonly string[]} [pending]
 * @returns {string[]} The declared pairs nobody exercised.
 */
export function missingPairs(spec, exercised, pending = []) {
  const seen = new Set(exercised);
  return declaredPairs(spec, pending).filter((pair) => !seen.has(pair));
}

/**
 * A pending operation that was exercised is a mistake either way: the server serves it and the list
 * is stale, or a test took the `404` of a route that does not exist for the operation's own.
 *
 * @param {Iterable<string>} exercised Pairs as `operationId status`.
 * @param {readonly string[]} pending
 * @returns {string[]} The exercised pairs of pending operations.
 */
export function pendingExercised(exercised, pending) {
  return [...new Set(exercised)].filter((pair) => pending.includes(pair.split(" ")[0] ?? ""));
}

/**
 * OpenAPI 3.0's `nullable` is not JSON Schema, and component references have to point into the
 * validator's own definitions.
 *
 * @param {any} node
 * @returns {any}
 */
function toJsonSchema(node) {
  if (Array.isArray(node)) return node.map(toJsonSchema);
  if (node === null || typeof node !== "object") return node;
  const schema = /** @type {Node} */ ({});
  for (const [key, value] of Object.entries(node)) {
    if (key === "nullable") continue;
    if (key === "$ref") schema.$ref = value.replace("#/components/schemas/", "#/definitions/");
    else if (key === "properties") schema.properties = mapValues(value, toJsonSchema);
    else if (key === "enum" || key === "default" || key === "example") schema[key] = value;
    else schema[key] = toJsonSchema(value);
  }
  return node.nullable === true ? { anyOf: [{ type: "null" }, schema] } : schema;
}

/**
 * @param {Node} object
 * @param {(value: any) => any} change
 */
function mapValues(object, change) {
  return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, change(value)]));
}

/**
 * The object a `$ref` such as `#/components/responses/NotFound` names; anything else unchanged.
 *
 * @param {Node} spec
 * @param {Node} node
 * @returns {Node}
 */
function resolveRef(spec, node) {
  if (!node.$ref) return node;
  const found = node.$ref.slice(2).split("/").reduce((/** @type {any} */ at, /** @type {string} */ key) => at?.[key], spec);
  if (!found) throw new Error(`The contract has a dangling reference: ${node.$ref}`);
  return resolveRef(spec, found);
}

/**
 * @param {Node} spec
 * @returns {(schema: Node, value: unknown, where: string) => string[]} What is wrong with a value.
 */
function schemaChecker(spec) {
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const definitions = mapValues(spec.components?.schemas ?? {}, toJsonSchema);
  const compiled = new Map();
  return (schema, value, where) => {
    let validate = compiled.get(schema);
    if (!validate) {
      validate = ajv.compile({ ...toJsonSchema(schema), definitions });
      compiled.set(schema, validate);
    }
    if (validate(value)) return [];
    return (validate.errors ?? []).map((/** @type {import("ajv").ErrorObject} */ error) => {
      const extra = error.params.additionalProperty;
      return `${where}${error.instancePath} ${error.message}${extra ? `: ${extra}` : ""}`;
    });
  };
}

/** @param {string} media */
const isJson = (media) => media === "application/json" || media.endsWith("+json");

/**
 * @param {string} media
 * @param {string} text
 * @returns {{ value: any } | null} `null` when a JSON body does not parse.
 */
function decode(media, text) {
  if (!isJson(media)) return { value: text };
  try {
    return { value: JSON.parse(text) };
  } catch {
    return null;
  }
}

/** @param {Headers} headers */
const mediaType = (headers) => (headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";

/**
 * @param {object} settings
 * @param {Node} settings.spec The parsed contract.
 * @param {string} settings.baseUrl
 * @param {(operationId: string, status: number) => void} [settings.record] Told about every answer
 *   that keeps the contract and has the expected status.
 * @param {number} [settings.timeoutMs]
 */
export function createContract({ spec, baseUrl, record = () => {}, timeoutMs = 30_000 }) {
  const operations = operationsOf(spec);
  const check = schemaChecker(spec);

  /**
   * @param {Node} response The declared response for the answer's status.
   * @param {Headers} headers
   * @returns {string[]}
   */
  function headerProblems(response, headers) {
    return Object.entries(/** @type {Node} */ (response.headers ?? {})).flatMap(([name, declared]) => {
      const header = resolveRef(spec, declared);
      const text = headers.get(name);
      if (text === null) return header.required ? [`required header ${name} is missing`] : [];
      if (!header.schema) return [];
      const numeric = ["integer", "number"].includes(resolveRef(spec, header.schema).type);
      return check(header.schema, numeric ? Number(text) : text, `header ${name}`);
    });
  }

  /**
   * @param {Node} response
   * @param {Headers} headers
   * @param {string} text
   * @returns {string[]}
   */
  function bodyProblems(response, headers, text) {
    if (!response.content) return text === "" ? [] : ["the contract declares no body, but there is one"];
    const media = mediaType(headers);
    const declared = response.content[media];
    if (!declared) {
      return [`content type "${media}" is not declared (declared: ${Object.keys(response.content).join(", ")})`];
    }
    const decoded = decode(media, text);
    if (!decoded) return ["the body is not valid JSON"];
    return declared.schema ? check(declared.schema, decoded.value, "body") : [];
  }

  /**
   * @param {string} operationId
   * @param {CallOptions} [options]
   * @returns {Promise<Answer>}
   * @throws {ContractViolation} When the answer breaks the contract or has another status than
   *   `expect`.
   */
  async function call(operationId, options = {}) {
    const operation = operations.get(operationId);
    if (!operation) throw new Error(`The contract has no operation ${operationId}`);
    const response = await send(operation, options);
    const text = await response.text();
    const { status } = response;

    const declared = operation.responses[String(status)];
    const problems = declared
      ? [
          ...bodyProblems(resolveRef(spec, declared), response.headers, text),
          ...headerProblems(resolveRef(spec, declared), response.headers),
        ]
      : [`status ${status} is not declared for ${operationId} (declared: ${Object.keys(operation.responses).join(", ")})`];
    if (options.expect !== undefined && status !== options.expect) problems.push(`expected status ${options.expect}`);

    const media = mediaType(response.headers);
    const body = text === "" ? undefined : (decode(media, text)?.value ?? text);
    if (problems.length > 0) {
      // Only a problem detail is quoted: a successful body can hold a session token.
      const said = status >= 400 && body?.title ? `\n  the server said: ${body.title}: ${body.detail ?? ""}` : "";
      throw new ContractViolation(
        `${operationId} (${operation.method} ${operation.path}) answered ${status}:\n` +
          `${problems.map((line) => `  - ${line}`).join("\n")}${said}`,
      );
    }
    record(operationId, status);
    return { status, headers: response.headers, body };
  }

  /**
   * @param {Operation} operation
   * @param {CallOptions} options
   */
  function send(operation, { params = {}, query, token, body, rawBody, headers = {} }) {
    const path = operation.path.replace(/\{(\w+)\}/g, (_, name) => {
      if (params[name] === undefined) throw new Error(`No value for {${name}} in ${operation.path}`);
      return encodeURIComponent(params[name]);
    });
    const url = new URL(path, baseUrl);
    for (const [name, value] of Object.entries(query ?? {})) {
      for (const one of [value].flat()) url.searchParams.append(name, String(one));
    }
    const sent = rawBody ?? (body === undefined ? undefined : JSON.stringify(body));
    return fetch(url, {
      method: operation.method,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        ...(sent === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      ...(sent === undefined ? {} : { body: sent }),
    });
  }

  return { call };
}

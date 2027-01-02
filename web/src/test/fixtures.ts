// Shared typed builders for API response literals in tests. Types come from the generated
// schema; pass `overrides` to change only what a test cares about.

import type { components } from "../api/schema";

export function loginResponse(
  overrides: Partial<components["schemas"]["LoginResponse"]> = {},
): components["schemas"]["LoginResponse"] {
  return {
    token: "token-1",
    expiresAt: 1_900_000_000_000,
    sessionId: "session-1",
    userId: 7,
    roles: [],
    language: "en",
    ...overrides,
  };
}

export function repositoryResponse(
  overrides: Partial<components["schemas"]["RepositoryResponse"]> = {},
): components["schemas"]["RepositoryResponse"] {
  return { id: 3, name: "Shop", location: "kotlin/shop", createdAt: 1_790_000_000_000, sourceControl: { choice: "DETECTED" }, ...overrides };
}

/** A repository whose origin is on GitHub, so that its places and commits can be opened there. */
export const sourceControl: components["schemas"]["RepositorySourceControl"] = {
  choice: "DETECTED",
  url: "https://github.com/acme/shop",
  host: "GITHUB",
  detectedUrl: "https://github.com/acme/shop",
  detectedHost: "GITHUB",
};

export function userResponse(
  overrides: Partial<components["schemas"]["UserResponse"]> = {},
): components["schemas"]["UserResponse"] {
  return { id: 7, name: "Alice Admin", email: "alice@aleph.local", roles: ["ADMIN"], language: "en", ...overrides };
}

type Schemas = components["schemas"];

export function indexJob(overrides: Partial<Schemas["IndexJob"]> = {}): Schemas["IndexJob"] {
  return {
    id: 11,
    repositoryId: 3,
    status: "SUCCEEDED",
    requestedByUserId: 1,
    requestedAt: 1_790_000_100_000,
    startedAt: 1_790_000_101_000,
    finishedAt: 1_790_000_160_000,
    attempt: 1,
    maxAttempts: 4,
    filesDone: 120,
    filesTotal: 120,
    revisionId: 5,
    ...overrides,
  };
}

/** An open job, which has neither an end nor a revision. */
export function openJob(overrides: Partial<Schemas["IndexJob"]> = {}): Schemas["IndexJob"] {
  return indexJob({ status: "RUNNING", finishedAt: undefined, revisionId: undefined, filesDone: 30, phase: "READING", ...overrides });
}

export const currentRevision: NonNullable<Schemas["RepositoryResponse"]["currentRevision"]> = {
  id: 5,
  commit: { id: "0123456789abcdef0123456789abcdef01234567", time: 1_790_000_000_000, summary: "Add the cart" },
  indexedAt: 1_790_000_160_000,
};

const tally = {
  references: 100,
  exact: 50,
  container: 10,
  candidate: 5,
  external: 20,
  prefix: 3,
  unresolved: 12,
  notFound: 4,
  receiverUnknown: 7,
  tooMany: 1,
};

export function revisionResponse(overrides: Partial<Schemas["Revision"]> = {}): Schemas["Revision"] {
  return {
    id: 5,
    repositoryId: 3,
    jobId: 11,
    status: "READY",
    commit: currentRevision.commit,
    indexedAt: currentRevision.indexedAt,
    components: [{ component: "parse-kotlin", version: "1.2" }],
    files: { indexed: 110, syntaxErrors: 4, skipped: 6, noLanguage: 40, withoutReferences: 0 },
    skipped: [{ reason: "TOO_LARGE", count: 6 }],
    unlisted: [],
    plugins: [{ plugin: "kotlin", files: 120 }],
    bytes: 2_500_000,
    lines: 61_234,
    elements: [{ category: "TYPE", count: 42 }],
    dependencies: [{ category: "CALL", totals: { exact: 300, container: 20, candidate: 9 } }],
    resolution: { total: tally, byKind: [{ kind: "kotlin.calls", tally }] },
    // Every revision indexed now says how much of the history it has; a period is offered only where it is all of it.
    history: { state: "COMPLETE" },
    ...overrides,
  };
}

export const kindList: Schemas["KindList"] = {
  elementKinds: [
    { kind: "kotlin.class", plugin: "kotlin", label: "Class", category: "TYPE", external: false, table: false, endpoint: false },
    { kind: "kotlin.function", plugin: "kotlin", label: "Function", category: "CALLABLE", external: false, table: false, endpoint: false },
  ],
  dependencyKinds: [{ kind: "kotlin.calls", plugin: "kotlin", label: "calls", category: "CALL" }],
};

export function elementSummary(overrides: Partial<Schemas["ElementSummary"]> = {}): Schemas["ElementSummary"] {
  return {
    id: 7,
    name: "Cart",
    qualifiedName: "shop.cart.Cart",
    kind: "kotlin.class",
    category: "TYPE",
    external: false,
    test: false,
    origin: "WRITTEN",
    path: "src/main/kotlin/shop/cart/Cart.kt",
    size: 3,
    dependsOn: { exact: 4, container: 1, candidate: 2 },
    usedBy: { exact: 9, container: 0, candidate: 0 },
    unresolved: 6,
    ...overrides,
  };
}

export function elementDetail(overrides: Partial<Schemas["ElementDetail"]> = {}): Schemas["ElementDetail"] {
  return {
    ...(elementSummary() as Omit<Schemas["ElementSummary"], "measures">),
    key: "type:Cart",
    modifiers: ["data"],
    references: 80,
    ancestors: [{ id: 2, name: "cart", qualifiedName: "shop.cart", kind: "jvm.package", category: "NAMESPACE", external: false }],
    visibility: "PUBLIC",
    abstractness: "FINAL",
    lineStart: 12,
    lineEnd: 30,
    signature: "data class Cart(val id: Long)",
    ...overrides,
  };
}

/** The spread of a repository whose functions mostly have no branch, with a long tail. */
export function scoreSpread(overrides: Partial<Schemas["ScoreSpread"]> = {}): Schemas["ScoreSpread"] {
  return {
    callables: 1509,
    median: 0,
    p90: 5,
    p98: 18,
    max: 172,
    scores: [
      { score: 0, callables: 900 },
      { score: 1, callables: 400 },
      { score: 5, callables: 179 },
      { score: 18, callables: 29 },
      { score: 172, callables: 1 },
    ],
    ...overrides,
  };
}

export function revisionMeasures(overrides: Partial<Schemas["RevisionMeasures"]> = {}): Schemas["RevisionMeasures"] {
  return {
    rules: 1,
    fanCounted: true,
    changesCounted: true, reachCounted: true,
    complexity: { product: scoreSpread() },
    ...overrides,
  };
}

/** What the history of a revision says of the files that change together. */
export const coChangeHistory: NonNullable<Schemas["Revision"]["history"]> = {
  state: "COMPLETE",
  coChanges: { commits: 200, tooLarge: 3, leftOut: 0 },
};

/** A pair in two languages: of the first file's 10 changes and the second's 20, 8 were shared. */
export function coChange(overrides: Partial<Schemas["CoChange"]> = {}): Schemas["CoChange"] {
  return {
    id: 1,
    first: { path: "src/main/kotlin/shop/cart/Cart.kt", elementId: 7, changes: 10 },
    second: { path: "web/src/cart.ts", changes: 20 },
    shared: 8,
    dependency: "NONE",
    setAside: "NONE",
    ...overrides,
  };
}

export function elementMeasures(overrides: Partial<Schemas["ElementMeasures"]> = {}): Schemas["ElementMeasures"] {
  return {
    complexity: { cognitive: 172, inPassed: 160 },
    fan: { fanIn: 12, fanOut: 4, possibleFanIn: 3, possibleFanOut: 0 },
    changes: { total: 25, recent: 8.46, fixes: 6, unknownKind: 5 },
    ...overrides,
  };
}

/** What `getElement` says was measured on a type with a function that registers routes. */
export function detailMeasures(
  overrides: Partial<Schemas["ElementDetailMeasures"]> = {},
): Schemas["ElementDetailMeasures"] {
  return {
    complexity: {
      cognitive: 172,
      inPassed: 160,
      own: { cognitive: 14, inPassed: 9, cyclomatic: 8, depth: 3 },
      percentile: 98,
      constructs: {
        total: 9,
        withPoints: 2,
        items: [
          { line: 14, level: 0, points: 1, role: "LOOP", inPassedFunction: false },
          { line: 16, level: 2, points: 3, inPassedFunction: true },
        ],
      },
    },
    fan: { fanIn: 12, fanOut: 4, possibleFanIn: 3, possibleFanOut: 1, level: "DECLARATION" },
    changes: { total: 25, recent: 8.46, fixes: 6, unknownKind: 5, hotspot: 973 },
    ...overrides,
  };
}

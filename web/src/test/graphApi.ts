// The contract's answers for the graph page's tests; pass overrides to change only what a test cares about.
import type { components } from "../api/schema";

type Schemas = components["schemas"];

const NO_DEPENDENCIES = { exact: 0, container: 0, candidate: 0 };

export function graphNode(id: number, over: Partial<Schemas["GraphNode"]> = {}): Schemas["GraphNode"] {
  return {
    id,
    name: `n${id}`,
    qualifiedName: `app.n${id}`,
    kind: "jvm.package",
    category: "NAMESPACE",
    external: false,
    test: false,
    dependsOn: NO_DEPENDENCIES,
    usedBy: NO_DEPENDENCIES,
    unresolved: 0,
    ...over,
  };
}

export function graphResponse(over: Partial<Schemas["Graph"]> = {}): Schemas["Graph"] {
  return {
    level: "NAMESPACE",
    nodes: [],
    contextNodes: [],
    edges: [],
    totalNodes: over.nodes?.length ?? 0,
    truncated: false,
    contextTruncated: false,
    edgesTruncated: false,
    references: 0,
    unresolved: 0,
    ...over,
  };
}

export function elementRef(id: number, over: Partial<Schemas["ElementRef"]> = {}): Schemas["ElementRef"] {
  return { id, name: `n${id}`, qualifiedName: `app.n${id}`, kind: "jvm.package", category: "NAMESPACE", external: false, ...over };
}

export function elementDetail(id: number, over: Partial<Schemas["ElementDetail"]> = {}): Schemas["ElementDetail"] {
  return {
    ...elementRef(id),
    test: false,
    origin: "WRITTEN",
    size: 1,
    dependsOn: NO_DEPENDENCIES,
    usedBy: NO_DEPENDENCIES,
    unresolved: 0,
    modifiers: [],
    references: 0,
    ancestors: [],
    key: `jvm.package:n${id}`,
    ...over,
  };
}

export function kindList(): Schemas["KindList"] {
  return {
    elementKinds: [
      { kind: "jvm.package", plugin: "jvm", label: "package", category: "NAMESPACE", external: false, table: false, endpoint: false },
      { kind: "kotlin.class", plugin: "kotlin", label: "class", category: "TYPE", external: false, table: false, endpoint: false },
    ],
    dependencyKinds: [
      { kind: "kotlin.calls", plugin: "kotlin", label: "calls", category: "CALL" },
      { kind: "kotlin.constructs", plugin: "kotlin", label: "constructs", category: "CALL" },
      { kind: "kotlin.imports", plugin: "kotlin", label: "imports", category: "IMPORT" },
    ],
  };
}

export function sitePage(over: Partial<Schemas["DependencySitePage"]> = {}): Schemas["DependencySitePage"] {
  return { items: [], totals: NO_DEPENDENCIES, page: 1, pageSize: 20, total: 0, ...over };
}

export function dependencySite(line: number, over: Partial<Schemas["DependencySite"]> = {}): Schemas["DependencySite"] {
  return {
    source: elementRef(1),
    target: elementRef(2),
    kind: "kotlin.calls",
    category: "CALL",
    certainty: "EXACT",
    path: "src/main/kotlin/App.kt",
    line,
    ...over,
  };
}

export function revisionSummary(id: number): Schemas["RevisionSummary"] {
  return { id, commit: { id: "0123456789abcdef0123", time: 1_790_000_000_000, summary: "a commit" }, indexedAt: 1_790_000_100_000 };
}

export function indexJob(over: Partial<Schemas["IndexJob"]> = {}): Schemas["IndexJob"] {
  return {
    id: 5,
    repositoryId: 3,
    status: "PENDING",
    requestedByUserId: 1,
    requestedAt: 1_790_000_000_000,
    attempt: 0,
    maxAttempts: 4,
    filesDone: 0,
    ...over,
  };
}

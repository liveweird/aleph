// The questions the editor offers. Data only, so that a test against a running server can read them and send each
// through `checkQuery`.
import type { ParseKeys } from "i18next";

export interface QueryExample {
  /** The sentence that says what the query asks. */
  label: ParseKeys;
  query: string;
  /** An element kind the query names: it is offered only where a plugin declares it. */
  kind?: string;
  /** What in the query stands for something of the reader's, to be typed over. */
  part?: string;
}

export const QUERY_EXAMPLES: readonly QueryExample[] = [
  {
    label: "query.example.hardChanging",
    query: "MATCH (f:callable) WHERE f.cognitive > 15 AND f.changes > 10 AND f.test = false RETURN f",
  },
  // There is no neutral word for a constructor, which nearly nothing is found to call.
  {
    label: "query.example.uncalled",
    query: "MATCH (f:kotlin.function) WHERE NOT EXISTS { (f)<-[:calls]-() } RETURN f",
    kind: "kotlin.function",
  },
  {
    label: "query.example.dependents",
    query: "MATCH (a:type)-[:depends*1..3]->(t:type {name: 'TypeName'}) RETURN a, t",
    part: "TypeName",
  },
  {
    label: "query.example.endpoints",
    query:
      "MATCH (e:spring.endpoint)<-[:contains]-(h:callable)-[:calls*1..3]->(f:callable {name: 'functionName'}) RETURN e, h, f",
    kind: "spring.endpoint",
    part: "functionName",
  },
  {
    label: "query.example.mutual",
    query: "MATCH (a:type)-[:depends]->(b:type), (b)-[:depends]->(a) RETURN a, b",
  },
  {
    label: "query.example.busyFiles",
    query: "MATCH (f:file) WHERE f.depIn >= 50 AND f.recentChanges >= 5 RETURN f",
  },
];

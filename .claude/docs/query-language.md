# The query language

A small, read-only subset of openCypher, as in Toadie, over one revision. A query returns elements. The choices behind
it are in `decisions.md` (2026-12-28).

**What exists.** `server/pkg/aleph/query` reads a query, checks it and plans it. `apps/aleph-api/queries` turns a plan
into SQL, which the `query` command of `aleph-api` runs (`operations.md`), and serves it over HTTP: a query is checked,
and the elements it returns are listed or drawn as a graph ("The API"). The web follows. The package is pure
(`caps: []`) and names no language: the kinds of the plugins are handed to it as data.

| Function | Gives |
|---|---|
| `parse(text)` | The tree of the query, or the first thing that keeps the text from being one |
| `check(query, vocabulary)` | Everything else that is wrong with it, in the order of the text |
| `plan(query, vocabulary)` | The stages that answer it; one that does not check clean is refused with what `check` finds |
| `absence(query)` | Whether it asks for something that is missing |
| `measures(query)` | Which measures of a revision it reads |
| `Vocabulary.new(plugins)` | The words a query may use: the neutral ones and the plugins' kinds |

A Blood trap ends the API process, so no text may cause one. The lexer works on characters, never on byte offsets, and
stops at the length cap. The parser calls itself only for `NOT`, parentheses and `EXISTS`, and counts the depth before
it does. A chain of `AND` or of `OR` is one list, so no tree is deeper than the text nests.

## Examples

The questions the language was made for. `server/pkg/aleph/query` tests that all four read and check clean.

```
MATCH (a:type)-[:depends*1..3]->(t:type {name: 'EntityService'}) RETURN a, t
MATCH (a:type)-[:calls]->(r:type) WHERE r.name ENDS WITH 'Repository' AND NOT a.name ENDS WITH 'Service' RETURN a, r
MATCH (f:callable) WHERE f.cognitive > 15 AND f.changes > 10 AND f.test = false RETURN f
MATCH (f:callable) WHERE NOT EXISTS { (f)<-[:calls]-() } RETURN f
```

## Grammar

```
query        := matchClause+ RETURN DISTINCT? ('*' | variable (',' variable)*) EOF
matchClause  := MATCH pattern (',' pattern)* (WHERE expression)?
pattern      := node (edge node)*
node         := '(' variable? (':' label ('|' label)*)? propertyMap? ')'
edge         := '-' body? '->' | '<-' body? '-'                -- '-->' and '<--' mean depends
body         := '[' (':' edgeType ('|' edgeType)*)? range? certaintyMap? ']'
label, edgeType := name ('.' name)?                            -- a neutral word, or a kind as <plugin>.<word>
range        := '*' (INTEGER? ('..' INTEGER?)?)?
certaintyMap := '{' certainty ':' STRING '}'                   -- exact | container | candidate | any
propertyMap  := '{' property ':' literal (',' property ':' literal)* '}'
expression   := OR / AND / NOT / '(' ')' over predicates, in that order of binding
predicate    := EXISTS '{' pattern (',' pattern)* (WHERE expression)? '}'
              | operand (('=' | '<>' | '!=' | '<' | '<=' | '>' | '>=') operand
                | IN '[' literal (',' literal)* ']' | CONTAINS STRING | STARTS WITH STRING
                | ENDS WITH STRING | IS NOT? NULL)?
operand      := variable '.' property | literal
literal      := STRING | '-'? NUMBER | TRUE | FALSE | NULL
```

- Keywords take any casing. A variable is `[A-Za-z_][A-Za-z0-9_]*` and no keyword: `(order:type)` and `(call:callable)`
  are refused, with the word named as reserved. The keywords are those of the grammar and of the clauses refused below.
  A keyword is a name after `:` and after `.`, which is how `contains` is both the string operator and the edge type.
- A name may be in backticks, where two backticks stand for one. A variable may not.
- A string takes `'` or `"` and the escapes `\\ \' \" \n \t \r \uXXXX`. A character above U+FFFF is two `\u` escapes, a
  pair. Half a pair and `\u0000` are refused, as is a NUL character in a string or a name.
- A number is digits, with a fraction or not. A whole number must fit 64 bits. A decimal is kept as written.
- Comments are `// ...` and `/* ... */`.
- An arrow has no space or comment inside it, so `a.x < -1` is a comparison.
- A line ends at a line feed. Positions are 1-based, a column counts UTF-16 code units, as the editor's offsets do, and
  the end is the place after the last character.

## Words

**Labels:** `module`, `namespace`, `file`, `type`, `extension`, `callable`, `value` (the category), or an element kind of
a plugin. **Edge types:** `depends` (any dependency), `contains` (parent to child), the nine categories `imports`,
`inherits`, `implements`, `extension_of`, `uses_type`, `calls`, `accesses`, `annotated_with`, `wired_to`, or a
dependency kind of a plugin. Both take any casing.

**Properties** are written exactly, and all are neutral.

| Property | Type |
|---|---|
| `name`, `qualifiedName`, `path` (the file it is written in) | text |
| `kind`, `category`, `origin`, `visibility`, `abstractness` | text, the contract's words in lower case |
| `external`, `test`, `static`, `mutable` | true or false |
| `size`, `lines` | whole number: elements inside; lines from first to last |
| `depIn`, `depOut`, `unresolved` | whole number: places (exact and container); for `unresolved`, references and names that a framework did not find |
| `cognitive`, `fanIn`, `fanOut`, `changes`, `reaching` | whole number |
| `recentChanges`, `recentReaching` | decimal, as the page shows it |
| `hotspot` | decimal, in per cent, 0 to 100, as the page shows it |

**Values.** Five properties take a word of a set, in any casing:

| Property | Words |
|---|---|
| `category` | `module`, `namespace`, `file`, `type`, `extension`, `callable`, `value` |
| `kind` | the element kinds of the plugins |
| `origin` | `written`, `generated`, `synthesized` |
| `visibility` | `public`, `module`, `namespace`, `subtypes`, `private` |
| `abstractness` | `abstract`, `open`, `final` |

With `=`, `<>`, `IN` and in a property map another word is refused. `CONTAINS`, `STARTS WITH` and `ENDS WITH` take any
text. `Vocabulary.values` gives the words, for the checks now and the editor's completion later. In a plan every text
that meets such a property is in the casing of the set: a whole word as `Vocabulary.values` gives it, any other text in
lower case. **The SQL step turns it into the database's casing** (upper case for `origin`, `visibility`, `abstractness`
and `category`), so that a query written in any casing finds the same rows.

## What a query means

The rules the plan and the SQL are written to.

**One step.** `(a)-[:T]->(b)` holds when a stored dependency of type T has its source in a (a itself or inside it), its
target in b, and its source outside b.

| Case | Holds? |
|---|---|
| a and b have nothing in common | whenever such a dependency exists |
| a is b | never: a dependency wholly inside b is inside it |
| a inside b, as a method in its class | never: the source is inside b |
| b inside a, as a class and its method | when the source is outside b |

So `NOT EXISTS { (x)<-[:T]-() }` is true exactly when no T-dependency enters x from outside x, which is what `usedBy`
counts. The rule is not symmetric: "x depends on nothing outside itself" is asked with `x.depOut = 0`, not with a
pattern. "Members that use other members of their own type" is written with containment:
`(t)-[:contains]->(m)-[:calls]->(n)<-[:contains]-(t)`.

**Certainty.** Exact and container dependencies are followed. `{certainty: 'any'}` or one certainty asks for others.

**Several steps.** `-[:T*1..3]->` runs between elements that carry the labels of its two ends, which must be the same,
and each step is the step above. The labels compare as sets, in any casing, and a variable's are those of its first
mention with some, wherever that stands. Ends without labels are refused: any level would count in between. The lower
bound is 0 or 1, and `*` alone is 1 to 10. Exactly n steps are written as n edges. `contains` is parent to direct child
and `contains*` is any depth; containment has no such rule about its ends.

**One query, one whole.** The patterns of all `MATCH` clauses hang together through shared variables, since two parts
apart would pair every match of one with every match of the other. Inside an `EXISTS`, each pattern shares a variable
with what is bound by then, or with a pattern before it in the same block.

**External and test elements** match like any other; `x.external = false` and `x.test = false` narrow. What the page
shows of the result is chosen by two switches; the one for libraries is the same on every page
([own-and-external](web/own-and-external.md)). External elements are never a source.

**NULL** follows SQL's three-valued logic: `x.cognitive > 15` and `NOT x.cognitive > 15` both drop what was not
measured, and `x.cognitive IS NULL` finds it. `EXISTS` is never unknown.

**Variables.** A `WHERE` sees the variables of its own `MATCH` and of those before it. What only an `EXISTS` binds is
its own. A mention without labels refers to the variable; the first mention with labels gives them, and a later one
must give the same.

## The plan

`plan` turns a checked query into data: its nodes, by number, and a list of stages. Everything is resolved (labels,
edge types, certainties, properties, words), so the SQL step reads neither the text nor the vocabulary. The package
holds no SQL and no column names.

| Stage | What it does |
|---|---|
| `Seed` | gives the first node its elements, with the conditions on it alone |
| `Hop` | follows one edge from a node that has its element to one that has none, with the conditions on the new node |
| `Path` | a hop repeated, 0 or 1 to at most 10 steps; the conditions are those of the end, the labels of every step |
| `Check` | an edge, or a path, between two nodes that both have their element |
| `Filter` | conditions on several nodes, at the first stage after which all of them have their element |
| `Result` | the nodes of `RETURN`, whose elements together are the answer |

- **Order.** The first node is the most constrained: an equality on `name`, then on `qualifiedName` (`=` or `IN`), then
  `CONTAINS`, `STARTS WITH` or `ENDS WITH` on `name`, then an exact kind, then a category, then nothing. Only a condition
  that must hold counts for this, not one under `OR` or `NOT`. Among equals, a node with a condition of its own goes
  before one without, and before both one with a condition that leaves out much: an equality or `IN` on what is no flag,
  a number compared by size with a value, or a part of a text. A flag, `<>`, `NOT` and `OR` count for less, and
  `NOT EXISTS` for nothing. From there an edge between two nodes that have their element is checked at once; else the
  edge to the most constrained next node is followed. What is still equal goes by what stands first in the text.
- **Sums by file.** An edge of dependencies whose two ends have labels, each of them of the category module, namespace
  or file (a kind counts by its category), is marked `coarse`.
- **Conditions.** `AND` is split, `OR` and `NOT` stay whole. A property is on the left of its comparison.
- **What is carried.** Each stage says which nodes are bound after it and which of them a later stage still reads. A
  path whose start is read no more needs only the set of its ends.
- **`bare`.** A hop whose new node has no label and no condition and is read by nothing asks only whether the edge
  exists, so the SQL needs no walk up from it: `NOT EXISTS { (f)<-[:calls]-() }`.
- **`EXISTS`** is a plan of its own that starts from the nodes of the query it reads, and holds where it has a row. It
  has no `Seed` and no `Result`, and it can be empty, which always holds: `EXISTS { (a) }`. What it says of a node of
  the query, labels too, holds only inside it.

`PlanError` is `Refused` with the findings, or `Incomplete`, which says that the planner left something of a checked
query out. No query is known to give it.

## The SQL

`run_query(revision, plan, caps)` in `apps/aleph-api/queries/repository.blood` writes one statement for the whole plan
and runs it in a read-only transaction that sees one moment, over a revision that the other reads would serve. It
answers with the ids of the elements, in order, and the rows of each stage, or with a refusal.

Each stage is a chain of `MATERIALIZED` CTEs that reads the one before. A row has the id and `last_id` of every node
that a later stage reads (`n0`, `l0`, ...), and `s<stage>_0` is what a stage hands on.

| Stage | SQL |
|---|---|
| `Seed` | the elements of the revision with the labels and conditions |
| `Hop` | `p`: a `LATERAL` probe from each row; `g`: one row for each thing found; `r`: the element looked up, or walked up from, once for each |
| `Path` | `p`, `g` and `r` again for each step; `c<stage>_<step>` is `r` distinct, `EXCEPT` the earlier steps; then the conditions of the end |
| `Check` | `EXISTS` between the two elements, read by the index of the end that holds fewer ids; for a path, the steps from the source, keeping the rows that came to the target |
| `Filter` | the rows of `elements` of the nodes it reads, joined by the primary key, and the conditions |
| `EXISTS` | a correlated subquery built of the same probes, one `LATERAL` for each node of the block |
| `Result` | the `UNION` of the returned nodes |

How a hop probes, from an element with the range `id` to `last_id`:

| To find | Probe | Then |
|---|---|---|
| the source of a dependency | `target_id` in the range and `source_id` outside it; for an external element also the targets inside it, walked by `parent_id` | walk up from each source |
| the target of a dependency | `source_id` in the range, grouped by target with the lowest and highest source | walk up from the target, leaving out what contains them all |
| a child, a parent | `parent_id`; the primary key | look up |
| anything inside, anything around | the range of ids, or the walk for an external element; `parent_id` | look up; walk up |
| only that there is a dependency (`bare`) | `EXISTS` over the same probe | nothing |

**Sums by file.** A `coarse` edge reads the rows of `dependency_rollups` at level `FILE` in place of `dependencies`, in
a hop, a path, a check and an `EXISTS` alike: the same columns and the same conditions, fewer rows (a quarter on
Lettuce, with the same pairs). It is right because a module, namespace or file that holds an element also holds what the
element is drawn as at the file level. That rests on two things no shipped plugin breaks: no module or namespace lies
inside a file (a test holds the manifests to it; the core would allow a namespace there), and no dependency is written
at something coarser than a file, such as a module or a package. Such a dependency is left out of the sums by file, so
a `coarse` edge would miss it.

**One walk for each element.** Many rows of `g` can have found the same element: with 23,000 elements,
`(f:callable)-[:calls]->(m:module)` finds 14,000 targets 55,000 times. So `r` packs the rows into one for each element
found (`array_agg`), walks up from it once, and unpacks the rows beside what the walk came to (`unnest`). A join of the
walks to the rows would say the same, but without statistics PostgreSQL may do it row by row. A stage that carries no
other node has one row for each element already. Inside an `EXISTS` each row still walks for itself.

**Nothing of a query is written into the statement.** Every literal, kind name, category and pattern is a bound value;
`LIKE` patterns are escaped first. Certainties, properties and operators, and which category a word stands for, select
among constants of the source. `sql.frag` is given constants written there and nothing else, and the number in an
identifier is put together from the constants of its digits.

**Values.** Texts are compared by code points (`COLLATE "C"`). `recentChanges` and `recentReaching` are stored in
thousandths and `hotspot` from 0 to 1000, and both are compared as shown: counts, and per cent. What the history counts
(`changes` to `hotspot`) is NULL in a revision without the component `changes`. Path is the path of the element's file.
A query reads the whole history: the period that the pages of a repository can be set to does not narrow it.

**Limits.** `MAX_QUERY_ROWS` (300,000) and `MAX_QUERY_MILLIS` (2,000), handed to `run_query` so that they can be
measured with others: `aleph-api query --rows <n>` takes up to 2,000,000.

- Each probe and each set of rows reads through `LIMIT` cap + 1, before anything is made distinct. A plan with a stage
  over the cap is refused as `TooBroad` with the first such stage; nothing is cut. An `EXISTS` has no rows of its own to
  count, so only the time bounds it.
- The transaction sets its own `statement_timeout`. PostgreSQL cancels a statement that runs past it
  (`sql.Error.Timeout`), the transaction is rolled back, and the answer is `TooSlow`.
- A `Filter`, and a `Check` of one edge, only keep rows of the stage before them, so it is never they that are over the
  cap.
- The names of the elements, where `run_query_naming` is asked for them, are read in the same transaction.

**What the driver does** (read in its sources in the toolchain image). `PrepareMode.Never` still sends every value as a
protocol parameter, in an unnamed `Parse` and `Bind`. A task cancelled while a statement waits gets an I/O error from
the socket, and the driver closes that connection and drops it from the pool, so no transaction is left on a pooled
connection; PostgreSQL goes on with the statement until it notices or `statement_timeout` ends it. Cancelled between
statements, `tx_with` rolls back in a `defer`, where waits are not cancelled.

**Without statistics of the revision** the statement keeps to the rules of "What the queries need" in `indexing.md`. One
more was found: an element that a probe found is looked up by its primary key in a subquery of its own, and the
conditions are applied outside it. With the category among the conditions, PostgreSQL else took the index by category
and read every element of that category for each id. Likewise a probe for the dependencies into one element asks for
`target_id` from that id to it, not for `target_id =` it: with `=` the primary key gives the rows in the wanted order
too, and was read through the whole revision for each id (4 s where the index by target takes milliseconds).

**The statement is not kept prepared.** Each shape of query is another text. The driver keeps at most 64 statements on a
connection, so nothing grows without bound, but 10,000 different queries then kept 64 of them, 30 to 46 MB in the
PostgreSQL backend against 4.6 MB, and pushed the API's own out of the cache. Unprepared, a query is parsed each time,
on the order of a millisecond for an ordinary one.

## The API

`apps/aleph-api/queries/management.blood`. The contract is `openapi/documentation.yaml`.

| Operation | Takes | Answers |
|---|---|---|
| `checkQuery`, `POST /api/v1/query/check` | `{query}` | `{diagnostics, absence, measures}` |
| `queryElements`, `POST /api/v1/revisions/{id}/query/elements` | `{query}`; in the URL `page`, `pageSize`, `sort`, `external`, `test` | a page of the elements of the result, `total`, `leftOut {external, test}` |
| `queryGraph`, `POST /api/v1/revisions/{id}/query/graph` | `{query}`; in the URL `limit`, `category`, `kind`, `certainty`, `external`, `test` | `nodes`, `edges`, `totalNodes`, `truncated`, `edgesTruncated`, `edgesCounted`, `leftOut`, `references`, `unresolved` |

All are for every signed-in user and change nothing. They are `POST` because Blood's server refuses a request head over
8 KiB, and 2,000 letters of three bytes each are 18,000 bytes written into a URL.

- **`checkQuery`** needs no revision and reads no database. A text that does not check clean is a 200 with the findings,
  no absence and no measures.
- **`sort`** takes what `listElements` takes, and is by id without one.
- **`external` and `test`** show with `true` that alone, with `false` the rest, and without the parameter both. `total`
  counts what both leave. `leftOut` counts what each drops by itself: an element that both drop counts in both, and it
  is 0 without the parameter.
- **The picture.** The nodes are the `limit` elements of the shown result with the most connections, in the order of
  `getGraph`; elements of any levels, one inside another. An edge `a -> b` is there under the rule of "What a query
  means": a dependency has its source in `a`, its target in `b`, and its source outside `b`. `category`, `kind` and
  `certainty` choose the dependencies as they do for `getGraph`, so without `certainty` candidates count too, which the
  query follows only when asked. `test` also narrows them by their source. At most 5,000 edges, the heaviest.
- **Its edges** are read for the outermost ranges of ids the nodes cover, so a row is read once, and are then given to
  the pairs of nodes in Blood (`apps/aleph-api/queries/edges.blood`). Where every node is a module, namespace or file,
  the sums by file are read in place of the dependencies.
- **Edges that are too much.** The answer is a 200 with its nodes, no edges and `edgesCounted: false` where there are
  more than 400,000 rows or 100,000 ids inside the external nodes, where a statement of the edges runs past its time,
  where no time is left for one, or where the nodes nest so deep that giving the rows to the pairs would be more than
  15,000,000 steps in memory (`indexing.md`). The read is under a savepoint: a cancelled statement spends its
  transaction, which the driver then refuses to commit.
- **One moment.** The page or the picture is read in the transaction that ran the query. The query has its 2 s. After
  it, a page's statement of the counts has 600 ms and that of its rows 1 s. A statement about a picture's nodes has at
  most 500 ms and one about its edges at most 600 ms, and never more than what is left of the request's 4 s less what is
  kept back for what follows: 300 ms for the nodes, 700 ms for the edges. With less than 50 ms left of that, the edges
  are left out, and without it for the nodes the query is too slow. The time is counted from when the query time is
  charged. The ids of the result go back to PostgreSQL as one array (`indexing.md`, "What the queries need").
- **Query time** is limited for each user (`security.md`, "The query budget"). A revision that is not there costs its
  lookup.

| `type`, after `urn:aleph:problem:` | Status | When |
|---|---|---|
| `query-invalid` | 400 | The text does not parse or check. `detail` names the code, line and column of the first finding and no word of the query |
| `query-too-broad` | 400 | A stage comes to more than `MAX_QUERY_ROWS` rows |
| `query-too-slow` | 400 | The query ran past its 2 s, the counts of a page past 600 ms or its rows past 1 s, or a read of a picture's nodes past 500 ms or past what was left for it |
| `query-budget-spent` | 429 | The caller's query time is used up. `Retry-After` says for how many seconds |

A 400 without a type of its own is a malformed request: an id, a parameter, or a body that is no `{query}`. A fault of
the server, such as a checked query that gets no plan or no SQL, is a 500 that names only the fault.

The codes, features and measures are the names of the variants of `pkg/aleph/query` in upper snake case. A test holds
the lists of the contract to the server's.

## What is refused

Each refusal has a code, most have a feature, and all have a place. `parse` stops at the first; `check` tells the first
50 in the order of the text.

| Code | Feature | What |
|---|---|---|
| `Syntax` | `ExpectedToken` (subject: what), `ExpectedVariable`, `ExpectedName`, `ExpectedProperty`, `ExpectedValue`, `ExpectedString`, `ExpectedEnd` | not the grammar |
| `Syntax` | `ReservedVariable` (subject: the word) | a keyword where a variable belongs |
| `Syntax` | `BrokenArrow`, `UnclosedString`, `UnclosedName`, `UnclosedComment`, `IllegalCharacter` (subject), `BadEscape`, `NumberOutOfRange` | not a word of the language |
| `Unsupported` | `Write` (`CREATE MERGE SET DELETE DETACH REMOVE FOREACH LOAD`), `Call`, `With`, `Unwind`, `Union`, `OrderBy`, `Skip`, `Limit`, `OptionalMatch`, `Case`, `Xor` | a clause of Cypher |
| `Unsupported` | `Parameter`, `Function`, `Regex`, `PathVariable`, `EdgeVariable`, `UndirectedEdge` (`--`, `<-->`), `Projection` (`a.x`, `AS`) | a form of Cypher |
| `Unsupported` | `NestedExists`, `ExistsMatch`, `PatternPredicate`, `PathInExists`, `SeveralLabels` (`:A:B`), `NodeWhere`, `EdgeProperty` | a form of Cypher |
| `Unsupported` | `ConstantCondition` | a condition about no property: two literals, or one on its own |
| `Unsupported` | `LowerBound` | a range that starts above 1, `*3` included |
| `Unsupported` | `ContainsBounds`, `ContainsMixed`, `ContainsCertainty` | `contains` with bounds, with dependency types, with a certainty |
| `Unsupported` | `PathEnds` | a path whose ends name different labels, or none; placed at the edge |
| `Unsupported` | `Disconnected` | `MATCH` patterns that fall into parts with no variable in common; each part after the first, at its first pattern |
| `Unsupported` | `ExistsStart` | a pattern inside `EXISTS` that shares no variable with what is bound or with an earlier pattern of the block |
| `TooLong` | `QueryText`, `StringLiteral`, `QuotedName` | a cap |
| `TooMany` | `NodePatterns`, `Variables`, `Nesting`, `ListValues`, `PathSteps`, `QuerySteps` | a cap |
| `BadRange` | | the upper bound below the lower, or a bound that is no whole number |
| `UnknownLabel`, `UnknownEdgeType`, `UnknownProperty`, `UnknownCertainty` | | with a suggestion where one is near |
| `UnknownValue` | | a word that `category`, `kind`, `origin`, `visibility` or `abstractness` never has |
| `UnknownVariable` | none, or `BoundInExists` | not bound by a `MATCH` here |
| `DuplicateVariable` | | given other labels than before |
| `WrongType` | `TextProperty`, `NumberProperty`, `BooleanProperty` (what the property holds; subject: it) | a value or an operator that does not fit; true and false have no order |
| `NothingReturned` | | `RETURN *` with no variable |

A diagnostic is `{code, feature?, subject?, suggestion?, message, span}`. The message is English; the web words its own
from the code, the feature and the subject. A suggestion is a name that differs only in casing, or else the nearest one
few letters away, one that starts with the word, or from three letters on one that holds it.

## Caps

Constants of `ast.blood`.

| Cap | Value |
|---|---|
| Query | 2,000 UTF-16 code units |
| String literal, name in backticks | 256 UTF-16 code units |
| Node patterns, `EXISTS` included | 16 |
| Variable names | 16 |
| `NOT`, parentheses and `EXISTS` within one another | 32 |
| Values of an `IN` list | 50 |
| Steps of a path | 10 |
| Steps of all paths of dependencies together, each by its upper bound (`*` counts 10) | 30 |
| Findings `check` tells | 50 |

The steps bound the size of the statement, which has a few CTEs for each. Those of running a statement are under "The
SQL".

How long queries take is in `indexing.md`, "Queries of the query language".

## Absence and measures

`absence` is true when an `EXISTS` with a dependency edge stands under an odd number of `NOT`, or a comparison of
`fanIn`, `fanOut`, `depIn` or `depOut` with a number holds for 0, inside an `EXISTS` and in a property map too. The
answer then says that nothing was found, which is not that there is nothing. An `EXISTS` whose edges are all `contains`
does not count: containment is certain.

**What "nothing calls it" finds (2026-12-28).** 1,182, 1,422 and 859 functions of the product in Toadie, Flow and Lettuce,
and 74 to 82% of them are constructors and initialisers, since creating a type is stored on the type. `(f:kotlin.function)`
leaves them out. Of 21 others looked up in the sources most are used: Ktor starts them from `application.yaml`, or a
framework calls them. `callable` takes in endpoints too, which nothing in the code calls; a kind of a language leaves them
out. A call of an overloaded function counts for the type around it. So it is a list to start from, and
not one of dead code.

**Lines and changes of an endpoint.** An endpoint of Ktor spans the call that writes it with its handler, so its
`lines` say how long the handler is; one of Spring is one line. The changes of an endpoint are those of the function
it is written in, so all the endpoints of one function share them.

`measures` names the families read: `Complexity` (`cognitive`, `hotspot`), `Fan` (`fanIn`, `fanOut`), `Changes`
(`changes`, `recentChanges`, `hotspot`), `Reach` (`reaching`, `recentReaching`).

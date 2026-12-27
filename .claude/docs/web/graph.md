# The dependency graph (`web/`)

The canvas and its layout worker, ported from Toadie. It draws plain data and knows no language: the neutral category of
an element drives its colour and shape, and the exact kind is only ever shown as words. No page draws it yet.

## What a page passes in (`components/DependencyGraph.tsx`)

The types are in `utils/graphModel.ts`.

- `nodes`: `id`, `name`, `kind` (`<plugin>.<word>`), `category`, `external`, `test`, `parent?: {id, name}`, and
  `context?: true` for an element outside the asked scope (drawn dashed; a click opens it instead of selecting it).
- `edges`: `sourceId`, `targetId`, `counts: {category, certainty, count}[]`. Rows for one ordered pair are merged; a
  dependency with an end that is not drawn, or on itself, is left out.
- `selection` (a node, an ordered pair, or null), `onSelectionChange`, `onOpenNode`. The selection is the page's state.

The component fills the height of its parent. A new `nodes` or `edges` array is laid out again, so keep them stable.
Two things are left to the page: where the focus goes after a drill-in, and remounting it (a `key` per scope) if "Show
everything" should not carry over to another large scope. It lapses by itself once the graph is small.

Beside it: `components/GraphCategoryChips.tsx` switches dependency categories, and `hooks/useGraphFilterState.ts` keeps
the filters on the device and gives the request parameters. It stores what is switched OFF, so a new value starts on.

## States

Empty (`EmptyState`), the large-graph gate, computing, failed (timeout or error, with Retry) and the canvas
(`components/GraphLayoutGate.tsx` draws the panels). The previous picture stays while a newer one is computed, never
under a failure.

**The large-graph gate.** More than `LARGE_GRAPH_NODES` (300) elements in scope asks before laying out
(`utils/graphGate.ts`). Context elements do not count: a full default answer brings up to 100 of them.

## Layout

`utils/graphLayout.ts` runs dagre left to right, in a module worker (`utils/graphLayoutWorker.ts`), which the server's
`script-src 'self'` allows. `hooks/useGraphLayoutWorker.ts` gives it 30 s, replaces a stuck or dead worker, and computes
on the main thread where there is no `Worker`.

**Frames.** Elements are clumped by `parent` as a compound dagre graph and framed under its name. Each cluster needs an
explicit `setNode(id, {})` (dagre skips a node `setParent` created), never a per-cluster `rankdir`, and `nodesep` widens
to 36 while grouped so that the frame chrome fits between clusters. A lone parent is framed only beside unframed elements.

**The ranker** is always `tight-tree`: network simplex is sensitive to insertion order and can take minutes. The crossing
heuristic is dropped only for "Show everything".

**dagre throws on some valid graphs** (3.1.5, dagrejs/dagre#537): the layout is retried with other rankers and edge
orders. `test/layoutCrashGraph.json` is a small graph that reproduces it.

**A dense graph overflows the worker's stack.** dagre spreads one value per node, the dummy nodes of long edges included,
into `Math.max`. In Chromium this happened at 400 elements with 2,000 dependencies and at 300 with 5,000. The layout then
runs again on the heaviest half of the edges, and again, until it fits. Every edge is still drawn. A dagre upgrade may
remove the need: try a graph of that size in a browser first, because Node's larger stack hides it.

Measured in Chromium in a container (2026-12-27), worker time from request to reply:

| Elements | Dependencies | Time | Note |
|---|---|---|---|
| 300 | 450 | 0.2 to 0.4 s | |
| 300 | 1,500 | 1.6 to 3.2 s | |
| 400 | 1,500 | 2.2 to 2.6 s | |
| 400 | 2,000 | 2.3 s | edges thinned |
| 300 | 5,000 | 4.2 s | edges thinned |
| 500 | 5,000 | 6.6 s | edges thinned |

## The canvas (`components/GraphCanvas.tsx`)

- Positions are fixed: nothing is dragged or connected, and no layout is saved.
- A small graph is fitted at most at 100%, with 40 px around it for the frames. React Flow 13 reads a bare `padding`
  number as pixels, not as a fraction.
- The zoom floor is 0.05, or React Flow would clamp the fit. A very dense graph is wider than that shows.
- Above 300 drawn elements React Flow mounts only what is in view. Never declare node sizes beside it: React Flow then
  skips measuring, and edges lose their handles.
- Edges: solid is exact, dotted a container target, dashed a candidate; the surest certainty draws the line and the label
  counts the others. Width grows with the count.
- Up to 40 edges all are labelled; above that only the selection's, if they are no more than 40. A label wraps at 140 px
  (`ranksep` leaves room for it) and slides along its curve off nodes and other labels (`utils/graphLabelPlacement.ts`).

## Colour and shape

Colour is never the only sign: every category has its own glyph, and the box shape tells containers (square corners),
types and extensions (rounded), callables (a pill) and values (cut corners) apart. The legend names them all.

Seven categories cannot be told apart by colour alone (a seven-hue set without blue or purple fails the colour-vision
check), so there are three hues, and containers are grey: they never share a level with what they contain.

| Token (`themeVariables.ts`) | Categories | Light | Dark |
|---|---|---|---|
| `--aleph-graph-container` | module, namespace, file | `#636a72` | `#a6a6a6` |
| `--aleph-graph-type` | type, extension | `#007a61` | `#00b692` |
| `--aleph-graph-callable` | callable | `#bd7205` | `#d98201` |
| `--aleph-graph-value` | value | `#d96397` | `#ad587b` |

The three hues pass the `dataviz` skill's palette validator for all pairs (lightness, chroma, colour-vision and
normal-vision separation, 3:1 on the surface); run it again when changing one. `themeContrast.test.tsx` checks glyphs and
lines at 3:1 and the words at 4.5:1. Accent purple means selection and focus only.

## Keyboard

One Tab stop: the arrows, Home and End move between elements, Enter and Space select, Shift+Enter opens, E and Shift+E
step through the element's dependencies, Escape clears. Edge labels are for a pointer and are not Tab stops. On a
virtualized canvas the canvas itself takes Tab and passes it to an element. An element's accessible name starts with the
words on its box (WCAG 2.5.3); the selection is announced.

## Testing

Component tests mock `@xyflow/react` with `test/reactFlowStub.tsx`, which renders the app's own node and edge components
but measures, positions and culls nothing. `test/fakeWorker.ts` drives the worker states. What only a browser can show
(the drawing, the fit, label placement, the worker under the server's policy) belongs in the page's journey.

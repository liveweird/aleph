# The dependency graph (`web/`)

The canvas and its layout worker, ported from Toadie. It draws plain data and knows no language: the neutral category of
an element drives its colour and shape, and the exact kind is only ever shown as words. Its page is
`/repositories/:id/graph`. The other picture of that page, files in groups, is in [file-groups](file-groups.md).

## The page (`pages/RepositoryGraph.tsx`, `components/RepositoryGraphView.tsx`)

- **It is one of a repository's pages**: `RepositoryFrame` and `IndexStateNotice` around it, like the others.
- **The canvas takes what the window has left**, at least 24rem; so every filter, the categories included, is in the
  filter panel, closed until asked for, its toggle on the row of the breadcrumbs and the level.
- **It opens on packages.** Without a scope the levels are modules, packages and files; inside one, only those finer
  than the scope's own (`utils/graphScope.ts`). A click selects an element, a double click drills into it, and a click
  on a neighbour outside the scope moves the scope to it.
- **The address holds the scope, the level and the revision** (`hooks/useGraphScope.ts`), so Back works and a link
  reopens. It also says when libraries are shown ([own-and-external](own-and-external.md)). An element id belongs to one
  revision: an address of another one returns to the top and says so.
- **Libraries and test code start switched off** (`hooks/useGraphFilterState.ts`; the choice of libraries is the one of
  every page, [own-and-external](own-and-external.md)): the first view is there to show the product. With them the
  package graphs of three real projects had about 200 elements, without them about 35. The filter badge counts
  differences from that default, and the reset button returns to it.
- **Filters are stored on the device**, not in the address. External and test code are sent only when switched off.
  Whether libraries are shown is not the graph's own filter but the choice of every page.
- **What is missing is always said** (`components/GraphCompleteness.tsx`): that libraries or test code are left out, with
  a link that switches them on; cut elements, neighbours and lines; and how many references stayed unresolved out of how
  many. The way past a cut or a dense picture is to drill in or to narrow; there is no control for the limit of 300.
  It also asks for the revision: how many files were read without their references, and, where nothing was bound, that
  dependencies were not looked for, in place of any count of them.
- **More than 100 files are not drawn unasked** (`components/GraphPackageChoice.tsx`): at the file level of the whole
  repository or of a module, the reader chooses a package first, or asks for all of them. 300 files with 1,700
  dependencies took 7 s and could not be read. The packages offered are the repository's, and the chooser says so inside
  a module: they lie under its source sets, which `parentId` cannot ask through. A list of more than 100 says it is cut.
  Two packages of one name are told apart by the modules they lie under.
- **A picture on its way says so**: the one before stays, dimmed, under a spinner. A file picture too large to read that
  nobody asked for is not shown meanwhile. A picture also stays, under the error, when asking for it again fails.
- **A move made on the page keeps the keyboard's place** (`hooks/useFocusAfterMove.ts`): after a drill-in, a breadcrumb
  or a chosen package the current breadcrumb takes the focus.
- **A mark of one measure on every box** (`components/GraphMark.tsx`): chosen beside the level, none at first, stored on
  the device. It has the measures, shades and steps of the [code map](code-map.md). A box that is external has none; one
  that was not measured is hatched, and where all are, a line says that the level does not have it. The measure reaches
  the boxes through `GraphMarkContext`, because new nodes would be laid out again.
- **A selected dependency** opens `components/DependencyDrawer.tsx`: both ends, the counts, and the places in the code
  under the same level, scope and filters: without the `scopeId`, an end outside the scope would stand for less than in
  the picture, and fewer places would be listed than the edge counts. `components/CertaintyBadge.tsx` explains exact,
  container and candidate. The names of the ends and of each place lead to their [pages](element-page.md).
- **A panel waits 300 ms** after the selection, so that a double click reaches the element and not the panel's overlay.
  Closing it keeps the selection and gives the focus back.

## The picture of a query (`components/QueryGraphView.tsx`)

The same canvas, legend, filters, mark and panels as the graph of a scope; what both use is in `components/Graph*.tsx` and
`hooks/useGraph*.ts`. The query chooses the elements, so there is no scope and no level.

- **The filters of categories and kinds are the graph's own**, under the same keys, so the two pictures read alike.
  **Candidates start switched off**, unlike in the graph of a scope: a query follows them only where it asks, and "nothing
  calls it" would otherwise show calls. Where the text of the query names `candidate` or `any` they start on, and the
  choice made there is kept apart. The switch for test code is the query's, shared with the list; the one for libraries
  is that of every page.
- **Containment is no line**, and is read off frames made from each node's `parent` (`utils/queryFrames.ts`). The API
  gives a parent only as far as the next coarser level: a method's is its outermost type, a type's its file, a file's its
  package. So a type is framed with its methods, and a file or a package with the files or types they are the parent of,
  where both are in the answer. **A package does not frame its types, nor a file its methods, nor a nested type its
  own.** A lone element named like its file is not framed. Names are told apart within a frame, and frames of one name
  are lengthened by what they lie in.
- **The layout is packed** (`utils/graphPack.ts`): each connected group of elements and frames is laid out by itself and
  the groups are set on shelves, those with lines first; elements with neither a line nor a frame make one block. A group
  too large to read as one layered picture has its frames on shelves too, in the layered order from left to right. It
  opens at the top left, not on the most connected element.
- **What is not drawn is said** (`components/QueryGraphNotes.tsx`), the heaviest first and short sentences on one line:
  left out by the two switches, a missing measure, lines not counted, more elements or lines than are drawn. A line's
  panel has the counts and no places, which are asked by scope.
- **How lines are read is the legend's**: dashed candidates, and that a line counts what is inside its ends. The second is
  also said above the picture wherever one element of the answer may hold another (the levels differ), framed or not; the
  first where the picture also says that no dependency was found.
- **Opening an element's inside leaves the query** for the graph of that scope, with the focus on its breadcrumb; Back
  returns to the query. An element with nothing inside to draw stays. The focus moves only as the move is made, not on a
  reload of the entry. Inside test code or a library with its switch off the graph is empty, and offers the switch there.

## What a page passes in (`components/DependencyGraph.tsx`)

The types are in `utils/graphModel.ts`.

- `answer`: the picture of a query, see "The picture of a query" below.
- `nodes`: `id`, `name`, `kind` (`<plugin>.<word>`), `kindLabel?`, `qualifiedName?`, `category`, `external`, `test`,
  `parent?: {id, name}`, `measures?`, and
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

`utils/graphLayout.ts` (for a query part by part, see above) runs dagre left to right, in a module worker (`utils/graphLayoutWorker.ts`), which the server's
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
- **A box shows the telling part of a name** (`utils/graphNames.ts`). A long container name keeps its last two segments
  (`…shop.config`), split by whatever separates its qualified name; two boxes that would read alike get segments back.
  Then it takes two lines, and only past those is it cut in the middle. The tooltip and accessible name hold it whole;
  the name of a box cut in the middle starts with what the box reads (WCAG 2.5.3).
- **A frame of packages says what their names begin with** (`server · dev.aleph.shop`), and the boxes leave it off. The
  package that is that beginning keeps its name. Such a frame is drawn even where it is the only one.
- A small graph is fitted at most at 100%, with 40 px around it for the frames. React Flow 13 reads a bare `padding`
  number as pixels, not as a fraction.
- The zoom floor is 0.05, or React Flow would clamp the fit. A very dense graph is wider than that shows.
- Above 300 drawn elements React Flow mounts only what is in view. Never declare node sizes beside it: React Flow then
  skips measuring, and edges lose their handles.
- **An edge leaves and enters by the sides that face each other** (`utils/graphEdgeCurve.ts`), computed from the boxes'
  positions, not from React Flow's left and right handles: in a grid half the edges go backwards, and those would run
  round the picture behind the boxes. Two opposite edges run 18 px above and below the middle.
- Edges: solid is exact, dotted a container target, dashed a candidate; the surest certainty draws the line and the label
  counts the others.
- **Boxes come before lines** (`utils/graphStyles.ts`). Width and opacity grow with what an edge counts (exact and
  container; candidates only where there is nothing else) against the heaviest drawn, so that the few heavy ones stand out. With something selected its edges are drawn in full and the others
  fade almost away.
- **A small graph's line goes round a box** that lies in its way, such as one in a layer it skips (`aroundBoxes`).
- Up to 40 edges all are labelled; above that none at rest. A label wraps at 140 px and slides along its curve off nodes
  and other labels (`utils/graphLabelPlacement.ts`).
- **No label covers another.** It is shown only while it fits, the heaviest first: whole, else as its count alone (the
  grid's columns are too close for the words), else not at all; only the chosen edge's always. Pointing at an edge or,
  beside a selected element, at the other one, or focusing that one, shows the whole label; the panel lists everything.
- A label's accessible name begins with what is written on it (WCAG 2.5.3), and a line is announced by the names of its
  ends.

## The first view

A name is 14 px in its box and is to be at least 9 px on screen, which is a zoom of 0.65 (`READABLE_ZOOM`).

- **A layout too wide or too tall for that is re-packed into a grid** (`utils/graphWrap.ts`): each frame's elements
  together, column by column in dagre's left-to-right order. It is judged against the canvas at 1440 x 900
  (`FIRST_VIEW`), so the same picture comes out on every screen. Dagre alone made 30 to 37 densely connected packages
  3,300 to 6,800 px wide at any spacing or ranker, which showed names at 1.4 to 2.6 px. In the grid three real projects
  show them at 11 px.
- **What still cannot be read whole opens on its most connected element** at that zoom (`utils/graphOpening.ts`). The
  controls fit everything.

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
lines at 3:1 and the words at 4.5:1. A light edge at rest is drawn fainter than that on purpose: selecting an element
gives its edges in full. Accent purple means selection and focus only.

## Keyboard

One Tab stop: the arrows, Home and End move between elements, Enter and Space select, Shift+Enter opens, E and Shift+E
step through the element's dependencies, Escape clears. Edge labels are for a pointer and are not Tab stops. On a
virtualized canvas the canvas itself takes Tab and passes it to an element. An element's accessible name starts with the
words on its box (WCAG 2.5.3); the selection is announced.

## Testing

Component tests mock `@xyflow/react` with `test/reactFlowStub.tsx`, which renders the app's own node and edge components
but measures, positions and culls nothing. `test/fakeWorker.ts` drives the worker states. What only a browser can show
(the drawing, the fit, label placement, the worker under the server's policy) belongs in the page's journey.

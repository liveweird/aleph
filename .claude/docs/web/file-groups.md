# The groups of files (`web/`)

The second picture of the graph page: every file of product code as a square, in groups by coupling or by package. What
a group is and how sure it is: `model.md`, "Groups by coupling". The code: `components/RepositoryGroupsView.tsx` (the
page), `FileGroupsPicture.tsx`, `FileGroupsLegend.tsx`, `FileGroupsTable.tsx`, and `utils/fileGroups.ts`, which turns the
answer into boxes and cells and holds every rule below.

- **One picture, two arrangements.** By coupling a box is a group and its cells are packages; by package it is the other
  way around. The whole repository opens by coupling, a package by package (`defaultGrouping`).
- **The address holds the view, the arrangement, the grain and the scope** (`hooks/useGraphScope.ts`), without a
  default that nobody chose. Each view's address has only its own settings, and a change is a step that Back returns from.
- **Colour is the package, in at most three hues** (`openingPicks`: the three with the most files at first). Pressing a
  package gives it the hue of the one that has had it longest, and the others keep theirs. The rest is grey.
- **Hollow is not steady.** It is a shape, so it does not rest on seeing a colour. A file tied to no other is filled: it
  has no group to be unsteady in.
- **What is not settled is never named.** Its files stand in one box "Not settled", and do not count as groups.
- **Names that read the same are told apart:** groups by the central file, and by a number where that is the same as
  well; packages by their module.
- **Small cells of a crowded box fold into one,** "3 other packages". One alone keeps its name. The table folds nothing.
- **Pointing at a file** leaves only the files bright that it is tied to, and names the closest. These are the ties the
  API gives (the 20 strongest of each file), not every dependency.
- **The picture is one Tab stop.** The arrow keys move between squares and names, Enter opens the file or picks the
  package.
- **A revision without the component `groups`** says that its files were not grouped, and asks the API nothing. It can be
  an old one, or one whose groups could not be stored, so the page names no cause.
- **Files are the smallest thing drawn.** A type or a function as the scope shows its file.
- **Drawn by the flow of the page,** with no canvas and no layout worker: 933 squares were there within 1.2 s of opening
  the page, sign-in aside, at 390 and 1500 px without scrolling sideways.

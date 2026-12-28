# Links to the source control in the web app (`web/`)

Aleph keeps and shows no source code. Beside every file path, place in the code and commit id there is an icon that
opens the host's own page in a new tab. Where the address comes from: [indexing](../indexing.md) "What it records"; what
is served: the contract, `RepositorySourceControl` and `setRepositorySourceControl`.

## Which address, and which commit

- **A link needs an address and a family.** `url` and `host` of `sourceControl`, with a choice other than `NONE`. Without
  both there is no icon anywhere, and the text stands as before.
- **The commit is the current revision's.** `components/RepositoryFrame.tsx` provides it (`hooks/useSourceScope.ts`), and
  every view of a repository reads that revision. A panel of an earlier one is closed when a new one comes
  (`useElementSelection`, `useGraphPanel`), and the [page of an element](element-page.md) looks its element up in the new
  one. A view that ever showed another revision would need a scope of its own.
- A commit's own page needs no revision.

## Writing the address

- **Only `utils/sourceLinks.ts` writes one**, and nothing reaches an `href` without its checks: an `http` or `https`
  address without a user name, password, query or fragment; a full commit id; each name of a path escaped, and a path
  with `.`, `..` or an empty name refused; lines that are positive integers; the result still under the repository's own
  address. The stored address may hold percent escapes, which are kept as they are.
- **A link is written from the path as stored**, never from the text that is read. `utils/hiddenText.ts` writes out what
  cannot be seen, and a path written so names no file. The graph's elements keep a file's `path` beside its names.
- Aleph asks the host for nothing: no favicon, no preview. The link carries `rel="noopener noreferrer"`.

| Family | A file, lines 3 to 5 | A commit |
|---|---|---|
| GitHub | `/blob/<sha>/<path>#L3-L5` | `/commit/<sha>` |
| GitLab | `/-/blob/<sha>/<path>#L3-5` | `/-/commit/<sha>` |
| Bitbucket Cloud | `/src/<sha>/<path>#lines-3:5` | `/commits/<sha>` |
| Gitea, Forgejo | `/src/commit/<sha>/<path>#L3-L5` | `/commit/<sha>` |

The file and commit addresses of all four were tried on public pages on 2026-12-28, and each answered. The line ranges of
GitHub, GitLab and Gitea are those their own pages write. **Bitbucket's `#lines-3:5` is not confirmed**: its documentation
shows only another form, for one line. Where it is wrong, the right file still opens, at its top.

## Where the icon stands

- **A place is written by `components/SourcePlace.tsx`, a commit id by `components/CommitRef.tsx`**, so a new view gets
  its links by using them. `PlaceLink` is the icon alone, for a place told in other words (the reach picture).
  `components/QualifiedName.tsx` writes a file's qualified name, which is its path, as a place.
- **Beside, never inside.** Given `elementId`, the words are a link to that element's page
  ([element-page](element-page.md) "Names lead to it"), and the icon is its sibling.
- Its label names the place and the repository: the host, its port and the whole path, as `github.com/org/repo`. The
  icon says neither, and the host alone would not tell a wrong repository from the right one.
- A commit that was not pushed is linked too, and the host answers that it has no such page. So may an address detected
  from a stale `origin`.
- **No icon** beside a submodule, which is not a file of the repository, and none where only a name is written (graph
  boxes, map tiles, lists of names) or where no element can hold one (a tooltip, an option of a list to choose from).
- A co-changed file is always a file of the indexed commit: the pairs are counted over that commit's tree only.

## Saying where

An administrator opens "Source links" on a repository's page or in its row of the list
(`components/SourceControlModal.tsx`): what was detected is shown whatever is chosen, and another address starts from the
one in force or detected. Under the field stands the host the links will lead to, as the browser reads what is typed. The
fields are still while a save is on its way. A detected address on a host that is not well known (an SSH alias, a company's own server) has
no family, so it has no links until the administrator chooses "another address" and says which family it is.

**The detected address is text from the repository.** Whoever can write into its folder chose it, and saving it sends
every reader's links there. Where the family is unknown and the field holds the detected address, the dialog says so and
asks for the host to be checked.

Every signed-in user sees the address and where it came from, among the facts of the repository's page.

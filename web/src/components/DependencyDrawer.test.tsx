import { afterEach, describe, expect, test, vi } from "vitest";
import { currentRevision } from "../test/fixtures";
import { dependencySite, graphNode, graphResponse, sitePage } from "../test/graphApi";
import { jsonResponse, mockFetch } from "../test/http";
import { renderWithProviders, screen, within } from "../test/render";
import { InSourceScope } from "../test/sourceScope";
import { graphData } from "../utils/graphScope";
import DependencyDrawer from "./DependencyDrawer";

// The panel's counts, pages and filters are tested on the graph page (pages/RepositoryGraph.test.tsx), which stands in
// for the places in the code; here, what they lead to.
const end = (id: string, name: string, qualifiedName: string) => ({
  id,
  name,
  qualifiedName,
  kind: "kotlin.file",
  category: "FILE" as const,
  external: false,
  test: false,
});

describe("Panel of a dependency", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("leads from both files it joins and from each place to its line at the indexed commit", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch([
        {
          match: /\/api\/v1\/revisions\/8\/dependency-sites\?/,
          respond: () =>
            jsonResponse(200, sitePage({ items: [dependencySite(12)], total: 1, totals: { exact: 1, container: 0, candidate: 0 } })),
        },
      ]),
    );
    renderWithProviders(
      <InSourceScope>
        <DependencyDrawer
          revisionId={8}
          source={end("1", "App.kt", "src/App.kt")}
          target={end("2", "Users.kt", "src/Users.kt")}
          counts={[{ category: "CALL", certainty: "EXACT", count: 1 }]}
          places={{ level: "FILE", filters: {} }}
          kindLabels={new Map()}
          onClose={() => {}}
          onOpenElement={() => {}}
        />
      </InSourceScope>,
    );
    const drawer = await screen.findByRole("dialog", { name: "Dependency" });
    const blob = `https://github.com/acme/shop/blob/${currentRevision.commit.id}`;
    const link = (place: string) => within(drawer).findByRole("link", { name: `Open ${place} in github.com/acme/shop` });

    for (const path of ["src/App.kt", "src/Users.kt"]) {
      expect(await link(path)).toHaveAttribute("href", `${blob}/${path}`);
    }
    expect(await link("src/main/kotlin/App.kt:12")).toHaveAttribute("href", `${blob}/src/main/kotlin/App.kt#L12`);
  });

  test("leads from a file whose name holds what cannot be seen to that file, not to the name as it is written out", async () => {
    // As the graph page makes them of the server's answer, which writes such characters out in every name.
    const path = "src/Bad\u200B.kt";
    const file = { kind: "kotlin.file", category: "FILE" as const };
    const { nodes } = graphData(
      graphResponse({
        nodes: [
          graphNode(1, { ...file, name: "Bad\u200B.kt", qualifiedName: path }),
          graphNode(2, { ...file, name: "Users.kt", qualifiedName: "src/Users.kt" }),
        ],
      }),
      new Map(),
      "anonymous",
    );
    renderWithProviders(
      <InSourceScope>
        <DependencyDrawer
          revisionId={8}
          source={nodes[0]}
          target={nodes[1]}
          counts={[{ category: "CALL", certainty: "EXACT", count: 1 }]}
          kindLabels={new Map()}
          onClose={() => {}}
          onOpenElement={() => {}}
        />
      </InSourceScope>,
    );
    const from = await screen.findByRole("region", { name: "From" });
    const link = within(from).getByRole("link", { name: "Open src/Bad\\u200B.kt in github.com/acme/shop" });

    expect(link).toHaveAttribute(
      "href",
      `https://github.com/acme/shop/blob/${currentRevision.commit.id}/src/Bad%E2%80%8B.kt`,
    );
    // The grey stands behind the place and its link as one box: an inline one would be cut in pieces by them.
    expect(link.closest("code")).toHaveStyle({ display: "block" });
  });
});

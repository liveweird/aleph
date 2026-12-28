import type { ReactNode } from "react";
import { ElementPages } from "../hooks/useElementPage";
import { SourceScope } from "../hooks/useSourceScope";
import { elementPagePath } from "../utils/elementAddress";
import { sourceOf } from "../utils/sourceLinks";
import { currentRevision, sourceControl } from "./fixtures";

/** The repository of the component tests, whose current revision is number 5. */
const pageOf = (elementId: number) => elementPagePath(1, currentRevision.id, elementId);

/** A part of a repository's page where each element has a page, without the ways to the source control. */
export function InElementPages({ children }: { children: ReactNode }) {
  return <ElementPages.Provider value={pageOf}>{children}</ElementPages.Provider>;
}

/**
 * A part of a repository's page as `RepositoryFrame` provides it: hosted on GitHub, at the current revision's commit,
 * each element with a page.
 */
export function InSourceScope({ children }: { children: ReactNode }) {
  return (
    <SourceScope.Provider value={{ source: sourceOf(sourceControl), commit: currentRevision.commit.id }}>
      <InElementPages>{children}</InElementPages>
    </SourceScope.Provider>
  );
}

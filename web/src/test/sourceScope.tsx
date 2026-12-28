import type { ReactNode } from "react";
import { SourceScope } from "../hooks/useSourceScope";
import { sourceOf } from "../utils/sourceLinks";
import { currentRevision, sourceControl } from "./fixtures";

/** A part of a repository's page as `RepositoryFrame` provides it: hosted on GitHub, at the current revision's commit. */
export function InSourceScope({ children }: { children: ReactNode }) {
  return (
    <SourceScope.Provider value={{ source: sourceOf(sourceControl), commit: currentRevision.commit.id }}>
      {children}
    </SourceScope.Provider>
  );
}

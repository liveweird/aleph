import { lazy, Suspense } from "react";
import IndexStateNotice from "../components/IndexStateNotice";
import LoadingBlock from "../components/LoadingBlock";
import RepositoryFrame from "../components/RepositoryFrame";

// The canvas, with React Flow and dagre, loads only for a repository that has something to draw.
const RepositoryGraphView = lazy(() => import("../components/RepositoryGraphView"));

/** The dependency graph of a repository's current revision. */
export default function RepositoryGraph() {
  return (
    <RepositoryFrame fill>
      {(repository) => (
        <>
          <IndexStateNotice repository={repository} />
          {repository.currentRevision && (
            <Suspense fallback={<LoadingBlock mih={200} />}>
              {/* Keyed by the repository: nothing of one carries to the next. */}
              <RepositoryGraphView key={repository.id} revision={repository.currentRevision} />
            </Suspense>
          )}
        </>
      )}
    </RepositoryFrame>
  );
}

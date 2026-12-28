import { lazy, Suspense } from "react";
import IndexStateNotice from "../components/IndexStateNotice";
import LoadingBlock from "../components/LoadingBlock";
import QueryPanel from "../components/QueryPanel";
import QueryToggle from "../components/QueryToggle";
import RepositoryFrame from "../components/RepositoryFrame";
import type { RepositoryResponse } from "../api/repositories";
import { useAppliedQuery } from "../hooks/useAppliedQuery";
import { useBudgetWait } from "../hooks/useBudgetWait";
import { useQuerySection } from "../hooks/useQuerySection";

// The canvas, with React Flow and dagre, loads only for a repository that has something to draw.
const RepositoryGraphView = lazy(() => import("../components/RepositoryGraphView"));
const QueryGraphView = lazy(() => import("../components/QueryGraphView"));

/** The graph of one revision: of the scope its address holds, or of what the query of its address returns. */
function Graph({
  repositoryId,
  revision,
}: {
  repositoryId: number;
  revision: NonNullable<RepositoryResponse["currentRevision"]>;
}) {
  const query = useAppliedQuery();
  const budget = useBudgetWait();
  const section = useQuerySection(repositoryId, revision.id, query);
  const toggle = <QueryToggle section={section} />;
  const panel = <QueryPanel section={section} repositoryId={repositoryId} page="graph" waiting={budget.waiting} />;
  return (
    <Suspense fallback={<LoadingBlock mih={200} />}>
      {query.applied === undefined ? (
        <RepositoryGraphView revision={revision} queryToggle={toggle} queryPanel={panel} />
      ) : (
        <QueryGraphView
          key={`${revision.id} ${query.applied}`}
          revision={revision}
          query={query.applied}
          budget={budget}
          queryToggle={toggle}
          queryPanel={panel}
        />
      )}
    </Suspense>
  );
}

/** The dependency graph of a repository's current revision. */
export default function RepositoryGraph() {
  return (
    <RepositoryFrame fill>
      {(repository) => (
        <>
          <IndexStateNotice repository={repository} />
          {repository.currentRevision && (
            // Keyed by the repository: nothing of one carries to the next.
            <Graph key={repository.id} repositoryId={repository.id} revision={repository.currentRevision} />
          )}
        </>
      )}
    </RepositoryFrame>
  );
}

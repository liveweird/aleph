import IndexStateNotice from "../components/IndexStateNotice";
import RepositoryFrame from "../components/RepositoryFrame";
import RepositoryTablesView from "../components/RepositoryTablesView";

/** The tables of a repository's current revision: who reads and writes them, and how they refer to each other. */
export default function RepositoryTables() {
  return (
    <RepositoryFrame>
      {(repository) => (
        <>
          <IndexStateNotice repository={repository} />
          {repository.currentRevision && (
            // Keyed by the repository: nothing of one carries to the next.
            <RepositoryTablesView key={repository.id} repositoryId={repository.id} revision={repository.currentRevision} />
          )}
        </>
      )}
    </RepositoryFrame>
  );
}

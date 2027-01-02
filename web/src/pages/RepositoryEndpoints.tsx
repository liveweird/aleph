import IndexStateNotice from "../components/IndexStateNotice";
import RepositoryEndpointsView from "../components/RepositoryEndpointsView";
import RepositoryFrame from "../components/RepositoryFrame";

/** The endpoints of a repository's current revision, and the tables each of them leads to. */
export default function RepositoryEndpoints() {
  return (
    <RepositoryFrame>
      {(repository) => (
        <>
          <IndexStateNotice repository={repository} />
          {repository.currentRevision && (
            // Keyed by the repository: nothing of one carries to the next.
            <RepositoryEndpointsView key={repository.id} repositoryId={repository.id} revision={repository.currentRevision} />
          )}
        </>
      )}
    </RepositoryFrame>
  );
}

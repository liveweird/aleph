import IndexStateNotice from "../components/IndexStateNotice";
import RepositoryFrame from "../components/RepositoryFrame";
import RepositoryMapView from "../components/RepositoryMapView";

/** The code map of a repository's current revision: every file as large as its code, coloured by one measure. */
export default function RepositoryMap() {
  return (
    <RepositoryFrame fill>
      {(repository) => (
        <>
          <IndexStateNotice repository={repository} />
          {repository.currentRevision && (
            // Keyed by the repository: nothing of one carries to the next.
            <RepositoryMapView key={repository.id} repositoryId={repository.id} revision={repository.currentRevision} />
          )}
        </>
      )}
    </RepositoryFrame>
  );
}

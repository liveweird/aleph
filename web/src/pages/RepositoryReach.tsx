import IndexStateNotice from "../components/IndexStateNotice";
import RepositoryFrame from "../components/RepositoryFrame";
import RepositoryReachView from "../components/RepositoryReachView";

/** What the changes of one file of a repository's current revision reached. */
export default function RepositoryReach() {
  return (
    <RepositoryFrame>
      {(repository) => (
        <>
          <IndexStateNotice repository={repository} />
          {repository.currentRevision && (
            <RepositoryReachView
              key={repository.id}
              repositoryId={repository.id}
              revision={repository.currentRevision}
            />
          )}
        </>
      )}
    </RepositoryFrame>
  );
}

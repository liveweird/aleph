package shop.repos;

import java.util.List;
import org.acme.Auditing;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.query.Procedure;
import org.springframework.data.repository.Repository;

interface ReleaseNames extends JpaRepository<Release, Long> {
    List<Release> findByName(String name);

    Release readByName(String name);

    Release getByName(String name);

    List<Release> queryByName(String name);

    List<Release> searchByName(String name);

    List<Release> streamByName(String name);

    long countByName(String name);

    boolean existsByName(String name);

    List<Release> findFirstByNameOrderByIdDesc(String name);

    @Modifying
    void deleteByName(String name);

    void removeAllByName(String name);

    // Members of what is taken over, declared again.
    List<Release> findAll();

    Release save(Release release);

    void flush();

    // No names of queries.
    void refresh();

    List<Release> findbyName(String name);

    List<Release> countries();

    // The query is written.
    @Query("select a from Audit a")
    List<Audit> findByQuery();

    @Procedure("purge")
    void deleteByProcedure();

    // Code of their own.
    default long findByDefault() {
        return count();
    }

    static List<Release> findByStatic() {
        return null;
    }
}

interface MarkerNames extends Repository<Audit, Long> {
    List<Audit> findByActor(String actor);
}

// A class of its name may be what its methods run.
interface ImplementedRepository extends JpaRepository<Item, Long> {
    List<Item> findByName(String name);
}

class ImplementedRepositoryImpl {
}

interface AddedNames extends JpaRepository<Audit, Long>, Auditing {
    List<Audit> findByActor(String actor);
}

interface NoTableNames extends JpaRepository<Dog, Long> {
    List<Dog> findByName(String name);
}

interface UnmappedNames extends JpaRepository<Note, Long> {
    List<Note> findByName(String name);
}

interface PlainNames extends Gone {
    List<Release> findByName(String name);
}

interface GenericNames<T> extends JpaRepository<T, Long> {
    List<T> findByName(String name);
}

class NameCaller {
    void caller(ReleaseNames releases) {
        releases.findByName("a");
    }
}

// The entity is named to the interface in between, which takes it as a type parameter.
interface ThroughBaseNames extends Base<Release> {
    List<Release> findByName(String name);
}

package shop.repos;

import java.util.List;
import org.acme.Auditing;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;
import org.springframework.data.repository.Repository;

interface AppRepository extends JpaRepository<App, Long> {
    @Query("select n from Namespace n")
    List<Namespace> everything();
}

// It declares a member of what it takes over again, and two of one name.
interface NamespaceRepository extends CrudRepository<Namespace, Long> {
    List<Namespace> findAll();

    void save(String name);

    void save(Integer number);
}

interface ItemRepository extends Repository<Item, Long>, JpaSpecificationExecutor<Item> {
    default void reset(Object change) {
        delete(change);
        this.update(change);
    }
}

// What the type of another library adds is not known.
interface AuditRepository extends JpaRepository<Audit, Long>, Auditing {
}

interface NoteRepository extends JpaRepository<Note, Long> {
}

interface DogRepository extends JpaRepository<Dog, Long> {
}

interface Base<T> extends JpaRepository<T, Long> {
}

interface ReleaseRepository extends Base<Release> {
}

// A type parameter that is named as an entity is.
interface Shadow<App> extends JpaRepository<App, Long> {
}

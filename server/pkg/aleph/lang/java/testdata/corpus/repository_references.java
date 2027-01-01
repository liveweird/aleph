package shop.repos;

import jakarta.persistence.EntityManager;
import java.util.List;
import org.springframework.data.repository.CrudRepository;

class ReferenceService {
    private final AppRepository apps;
    private EntityManager entityManager;

    ReferenceService(AppRepository apps) {
        this.apps = apps;
    }

    void field(List<App> all) {
        all.forEach(apps::save);
    }

    void onThis() {
        supply(this.apps::count);
    }

    void parameter(List<Long> ids, AppRepository repository) {
        ids.forEach(repository::deleteById);
        ids.stream().map(repository::findById);
        run(repository::flush);
        run(repository::notAMember);
    }

    // A call and a reference of one declaration are one row.
    void both(App app) {
        apps.delete(app);
        run(apps::deleteAll);
    }

    // Declared by the repository, one of them twice: told by no reference, as by no call.
    void declared(NamespaceRepository namespaces) {
        supply(apps::everything);
        supply(namespaces::findAll);
        run(namespaces::save);
        run(namespaces::deleteById);
    }

    void audit(AuditRepository audits) {
        supply(audits::count);
    }

    void noTable(NoteRepository notes, DogRepository dogs) {
        supply(notes::findAll);
        supply(dogs::findAll);
    }

    // None of these is a method reference to a member of a repository.
    void lookalikes(Store store, PlainStore plain, Unknown unknown, App app) {
        run(store::save);
        run(plain::save);
        run(unknown::save);
        run(mystery()::save);
        run(entityManager::persist);
        run(App::new);
        run(AppRepository.class);
    }
}

interface ItemReferences extends CrudRepository<Item, Long> {
    default void onThis(List<Item> items) {
        items.forEach(this::save);
    }
}

// What is above is meant by a call and by a reference alike.
interface AboveReferences extends CrudRepository<Release, Long> {
    default void called(Release release) {
        CrudRepository.super.delete(release);
    }

    default void referred(List<Release> releases) {
        releases.forEach(CrudRepository.super::delete);
    }
}

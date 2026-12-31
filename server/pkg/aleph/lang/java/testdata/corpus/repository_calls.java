package shop.repos;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;

class AppService {
    private final AppRepository apps;
    private JdbcTemplate jdbc;

    AppService(AppRepository apps) {
        this.apps = apps;
    }

    void field(App app) {
        apps.save(app);
    }

    void onThis() {
        this.apps.findById(1L);
    }

    void parameter(AppRepository repository) {
        repository.deleteAll();
        repository.flush();
        repository.notAMember();
    }

    void inLambda(List<App> all) {
        all.forEach(app -> apps.delete(app));
    }

    void reference(List<App> all) {
        all.forEach(apps::delete);
    }

    void declared() {
        apps.everything();
    }

    void twice() {
        apps.findAll();
        apps.findAll();
        jdbc.query("select * from apps");
    }

    void ofKotlin(TicketRepository tickets) {
        tickets.saveAll(null);
    }
}

class NamespaceService {
    void use(NamespaceRepository namespaces) {
        namespaces.findAll();
        // Which of the two is meant is not told.
        namespaces.save(mystery());
        namespaces.findById(1L);
    }
}

class OtherServices {
    void audit(AuditRepository audits) {
        audits.count();
    }

    void noTable(NoteRepository notes, DogRepository dogs) {
        notes.findAll();
        dogs.findAll();
    }

    void generic(ReleaseRepository releases, Base<Release> base, Shadow<App> shadow) {
        releases.findAll();
        base.findAll();
        shadow.findAll();
    }
}

// None of these is a repository.
interface Store extends Gone {
}

class PlainStore {
    void save(Object one) {
    }
}

class NoRepositories {
    void use(Store store, PlainStore plain, Unknown unknown) {
        store.save(null);
        plain.save(null);
        unknown.save(null);
        mystery().save(null);
    }
}

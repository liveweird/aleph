package marked.panache;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "panache_users")
class PanacheUser {
}

// What a repository of Panache is given may hold a secret, in a part of a statement as in a whole one.
class PanacheUsers implements PanacheRepository<PanacheUser> {
    static final String KEPT = "password = 'CANARY-in-constant'";

    void fragment() {
        find("password = 'CANARY-in-fragment'");
        delete("token = ?1 /* CANARY-comment-of-fragment */", "CANARY-parameter-value");
        update("set token = 'CANARY-in-set'");
    }

    void statement() {
        list("from PanacheUser u where u.password = 'CANARY-in-statement' -- CANARY-line");
        stream("""
            select u from PanacheUser u where u.token = 'CANARY-in-block'""");
        delete("from PanacheUser where token = 'CANARY-in-delete'");
        update("update PanacheUser u set u.token = 'CANARY-in-update'");
    }

    void unread(String table) {
        count("name = '" + table + "' and token = 'CANARY-in-built'");
        String text = "from PanacheUser where token = 'CANARY-in-local'";
        list(text);
        delete("from " + table + " where token = 'CANARY-in-built-delete'");
        update("from PanacheUser u set u.token = 'CANARY-in-update-from'");
    }

    static String changing = "select p from CANARY_panache_not_final p";
    static final String UNNAMED = "select p from CANARY_panache_never_named p";
    // Read where the file of the reads names it, which is another file.
    static final String FAR_OF_PANACHE = "select * from CANARY_panache_far";

    // A constant of the file is read as its text, and neither what is not fixed nor one of another file.
    void kept() {
        find(KEPT);
    }

    void followed() {
        find(changing);
        list(marked.ConstantsMarked.FAR_OF_READS);
    }

    void unfound() {
        count("from Ghost where password = 'CANARY-unfound'");
        list("from PanacheUser; drop table CANARY_refused");
        find("#CANARY-named");
    }
}

// An entity is its own repository.
@Entity
@Table(name = "panache_notes")
class PanacheNote extends PanacheEntity {
    static void own() {
        find("token = 'CANARY-in-own'");
        PanacheNote.delete("from PanacheNote where token = 'CANARY-in-static'");
    }
}

class PanacheStreams implements io.quarkus.hibernate.reactive.panache.PanacheRepository<PanacheUser> {
    void reactive() {
        count("token = 'CANARY-in-reactive'");
    }
}

// The same names on what is no Panache: nothing of what they are given is a query.
class NotPanache {
    void other(org.example.Cache cache) {
        cache.find("from PanacheUser where token = 'CANARY-cache-find'");
        cache.list("from PanacheUser where token = 'CANARY-cache-list'");
        cache.stream("CANARY-cache-stream");
        cache.count("CANARY-cache-count");
        cache.delete("from PanacheUser where token = 'CANARY-cache-delete'");
        cache.update("update PanacheUser set token = 'CANARY-cache-update'");
        list("from PanacheUser where token = 'CANARY-bare'");
    }
}

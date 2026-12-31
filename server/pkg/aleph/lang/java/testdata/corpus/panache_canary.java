package marked.panache;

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
        find(KEPT);
        String text = "from PanacheUser where token = 'CANARY-in-local'";
        list(text);
    }

    void unfound() {
        count("from Ghost where password = 'CANARY-unfound'");
        list("from PanacheUser; drop table CANARY_refused");
        find("#CANARY-named");
    }
}

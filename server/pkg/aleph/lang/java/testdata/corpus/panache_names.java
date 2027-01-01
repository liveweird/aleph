package shop.panache.names;

import static com.acme.Util.count;

import com.acme.Audited;
import io.quarkus.hibernate.orm.panache.PanacheEntity;

class Tools {
    static void helper() {
    }

    static class Listed extends PanacheEntity {
        static void run() {
            helper();
            count();
        }
    }

    // Something else above it may have the name.
    static class More extends PanacheEntity implements Audited {
        static void run() {
            helper();
        }
    }
}

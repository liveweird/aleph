// A type from outside around a name may have a member type of it, which an import does not hide.
package shop.wild;

import jakarta.persistence.*;
import jakarta.ws.rs.core.Response;

abstract class Below extends Response {
    @Column
    Status status;
    EntityManager manager;
}

abstract class Beside implements java.io.Serializable {
    @Column
    String name;
}

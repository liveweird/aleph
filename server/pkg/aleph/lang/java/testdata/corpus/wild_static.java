// A static import brings the member types of a type as an import of them does.
package shop.wild;

import jakarta.ws.rs.*;
import static jakarta.ws.rs.core.Response.*;

class Stated {
    @GET
    Status status() {
        return Status.ACCEPTED;
    }
}

// The member types of a type, imported whole, and a package that is imported twice.
package shop.wild;

import jakarta.ws.rs.*;
import jakarta.ws.rs.core.Response.*;
import jakarta.ws.rs.*;

class Answered {
    @GET
    Status status(ResponseBuilder builder) {
        return Status.OK;
    }
}

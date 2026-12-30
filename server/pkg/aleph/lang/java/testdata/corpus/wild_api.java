// Packages imported whole beside static imports of all members of a type.
package shop.wild;

import jakarta.enterprise.context.*;
import jakarta.inject.*;
import jakarta.validation.constraints.*;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.*;
import static jakarta.ws.rs.core.MediaType.*;
import static jakarta.ws.rs.core.Response.Status.*;

@Path("/orders")
@ApplicationScoped
@Produces(APPLICATION_JSON)
class Orders {
    @Inject
    OrderStore store;

    @GET
    @Path("{id}")
    public Response one(@PathParam("id") @NotNull Long id, @Context UriInfo uri) {
        if (id == null) {
            return Response.status(NOT_FOUND).build();
        }
        return Response.ok(store.find(id), MediaType.APPLICATION_JSON_TYPE).build();
    }
}

@Singleton
class OrderStore {
    Object find(Long id) {
        return id;
    }
}

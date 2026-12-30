package shop;

import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;

@Path("stock/")
public class Stock {
    @GET
    public String all() {
        return "";
    }

    @POST
    @Path("{ item : [a-z]+ }/count")
    public void count(String item) {
    }

    @Path("shelf")
    public Shelf shelf() {
        return null;
    }

    static class Shelf {
        @GET
        String books() {
            return "";
        }
    }
}

@Path("/client")
interface Client {
    @GET
    String asked();
}

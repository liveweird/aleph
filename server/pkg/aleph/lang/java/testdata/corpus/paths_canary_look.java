package shop.marked;

import shop.marked.held.Held;

// Annotations that are written as those of Jakarta REST and are others.
class Looks {
    @interface Path { String value(); }
    @interface GET {}

    @Path(Held.LOOK)
    static class Resource {
        @GET
        void get() {}
    }
}

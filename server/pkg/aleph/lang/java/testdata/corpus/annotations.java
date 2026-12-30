package shop;

import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;

@Retention(RetentionPolicy.RUNTIME)
public @interface Route {
    String SEPARATOR = "/";

    String value();

    String[] methods() default { "GET" };

    int limit() default 1 > 0 && 2 > 1 ? 10 : 20;

    Class<?>[] handlers()[] default {};

    @interface Check {
        boolean strict() default false;
    }
}

@Route(value = "/a", limit = true ? 1 : 2)
class Handler {
    @SuppressWarnings(false ? "a" : "b")
    void handle(@Route("p") String path) {
    }
}

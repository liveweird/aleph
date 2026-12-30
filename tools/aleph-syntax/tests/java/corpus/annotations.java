@Deprecated
package sample;

import java.lang.annotation.*;

@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target({ ElementType.TYPE, ElementType.METHOD })
public @interface Route {
    String SEPARATOR = "/";

    String value();

    String[] methods() default { "GET" };

    Class<?> handler() default Object.class;

    Check check() default @Check(strict = true, limit = 1 + 2);

    @interface Check {
        boolean strict() default false;

        int limit();
    }

    enum Kind {
        ONE
    }
}

@Route(value = "/a", methods = { "GET", "POST" })
class Handler {
    @SuppressWarnings("unchecked")
    @javax.annotation.processing.Generated(value = "x", date = "y")
    <@Route("t") T> @Route("r") String handle(@Route("p") final String path, java.util.@Route("q") List<@Route("a") T> all) {
        return path;
    }
}

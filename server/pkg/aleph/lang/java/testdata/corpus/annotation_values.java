package demo;

import demo.Constants;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.eclipse.microprofile.config.inject.ConfigProperty;

@ConditionalOnProperty(prefix = "app", name = {"one", "two"}, havingValue = "CANARY")
public class Reads {
    @Value("${app.name}") String name;
    @Value(value = "a ${b.c:CANARY} \\${escaped} \t\u0041\101 \"q\"") String escaped;
    @Value(Constants.NAME) String constant;
    @Value(NAME) String plain;
    @Value("${" + "joined}") String joined;
    @ConfigProperty(name = "greeting.message", defaultValue = "CANARY") String greeting;
    @ConfigProperty String unnamed;
    @Value("""
        ${in.block}""") String block;
    @SuppressWarnings({}) int none;
    @SuppressWarnings(value = {@Value("${nested.one}"), "x"}) int nested;
    @Value(/* a comment */ "after.comment" // and one more
    ) int commented;

    Reads(@Value("${by.parameter}") String p) {}

    <T> void set(@Value("${by.method}") int n, java.util.@Value("in.type") List<T> items) {}
}

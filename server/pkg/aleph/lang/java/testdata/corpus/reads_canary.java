package canary;

import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.Name;
import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithName;

class Markers {
    List<@Size(message = "CANARY-type-argument") String> items;

    void take(@Value("${app.url:CANARY-parameter}") String given) {
    }

    @Value("""
        CANARY-text-block ${app.name}""")
    String block;

    @Value("\u0024{app.name:CANARY-escaped}")
    String escaped;

    @Value("${app.crowded:CANARY-crowded}")
    String crowded;

    @ConfigProperty(name = "app.name", defaultValue = "CANARY-fallback")
    String named;
}

record Component(@Name("CANARY-renamed") String first, @Value("${app.url:CANARY-component}") String second) {
}

@ConfigurationProperties(prefix = "CANARY prefix")
class Prefixed {
}

@ConfigMapping(prefix = "app.queue")
interface Renamed {
    @WithName("CANARY-with-name")
    String topic();
}

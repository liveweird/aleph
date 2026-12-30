package shop;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithName;

@ConditionalOnProperty(prefix = "app.feature", name = "on", havingValue = "CANARY-expected")
public class Reads {
    @Value("${app.url:CANARY-default}")
    private String url;

    @Value("#{'CANARY' + '${app.name}'} and ${app.missing:${app.url}}")
    private String several;

    @ConfigProperty(name = "app.name", defaultValue = "CANARY-fallback")
    String name;

    @ConfigProperty
    String unnamed;

    @Value("CANARY-plain-text")
    private String plain;

    @Value("#{systemProperties['CANARY-expression']}")
    private String computed;

    @Value("${app.kept:${CANARY-in-default}}")
    private String nested;

    @Query("select CANARY_query from t")
    void find() {
    }

    @ConfigProperty(name = "app.quarkus.Only")
    String cased;

    public Reads(@Value("${app.url}") String url) {
    }
}

@ConfigurationProperties(prefix = "app.mail")
class Mail {
    private String host;
    private int maxSize;
    private String kept;
    private final Retry retry = new Retry();

    public void setHost(String host) {
    }

    public void setMaxSize(int maxSize) {
    }

    public Retry getRetry() {
        return retry;
    }

    public void setVirtual(String virtual) {
    }

    public static class Retry {
        private int times;

        public void setTimes(int times) {
        }
    }
}

@ConfigMapping(prefix = "app.queue")
interface Queue {
    String topicName();

    @WithName("how-long")
    int timeout();

    Limits limits();

    interface Limits {
        int maxMessages();
    }
}

package bind;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import jakarta.annotation.ManagedBean;
import jakarta.inject.Inject;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import lombok.Setter;
import lombok.experimental.Accessors;
import org.springframework.boot.context.properties.bind.ConstructorBinding;
import org.springframework.validation.annotation.Validated;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.Name;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Component;
import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithName;
import io.smallrye.config.WithParentName;

@ConfigurationProperties("nest")
class Nest {
    private final Http http = new Http();
    private final Db db = new Db();

    public Http getHttp() {
        return http;
    }

    public Db getDb() {
        return db;
    }

    public void setHttp(Http http) {
    }

    public void setDb(Db db) {
    }

    static class Http {
        private final Timeout timeout = new Timeout();

        public Timeout getTimeout() {
            return timeout;
        }

        public void setTimeout(Timeout timeout) {
        }

        static class Timeout {
            private int connect;

            public void setConnect(int connect) {
            }
        }
    }

    static class Db {
        private final Timeout timeout = new Timeout();

        public Timeout getTimeout() {
            return timeout;
        }

        public void setTimeout(Timeout timeout) {
        }

        static class Timeout {
            private int connect;

            public void setConnect(int connect) {
            }
        }
    }
}

@Component
@ConfigurationProperties("scan")
class Scanned {
    private final Clock clock;
    private String zone;

    Scanned(Clock clock) {
    }

    public void setZone(String zone) {
    }
}

@ConfigurationProperties("wired")
class Wired {
    private final Clock clock;
    private String zone;

    @Autowired
    Wired(Clock clock) {
    }

    public void setZone(String zone) {
    }
}

@interface Composite {
}

@Composite
@ConfigurationProperties("custom")
class Composed {
    private final String first;

    Composed(String first) {
    }
}

@ConfigurationProperties("ctor")
class ByConstructor {
    private final String host;

    ByConstructor(@Name("the-host") String host) {
    }
}

@ConfigurationProperties("rec")
record Rec(@Name("import") String imported, String plain) {
}

@ConfigurationProperties("closed")
abstract class Closed {
    private int hidden;
    private int guarded;
    private int later;
    private int open;
    private Map<String, String> tags;
    private final WaitMap queue = new WaitMap();

    private void setHidden(int hidden) {
    }

    protected void setGuarded(int guarded) {
    }

    public abstract void setLater(int later);

    public void setOpen(int open) {
    }

    public Map<String, String> getTags() {
        return tags;
    }

    public WaitMap getQueue() {
        return queue;
    }

    static class WaitMap {
        private int size;

        public void setSize(int size) {
        }
    }
}

class Factory {
    @Bean
    @ConfigurationProperties("made")
    Object thing() {
        return new Object();
    }
}

@ConfigMapping(prefix = "names", namingStrategy = ConfigMapping.NamingStrategy.VERBATIM)
interface Verbatim {
    String someName();
}

@ConfigMapping(prefix = "skew")
interface Skew {
    boolean isB2BEnabled();

    int max_size();

    @WithName("a.b")
    String dotted();

    @WithParentName
    Lifted lifted();

    Inner inner();

    interface Lifted {
        String flat();
    }

    @ConfigMapping(prefix = "elsewhere", namingStrategy = ConfigMapping.NamingStrategy.SNAKE_CASE)
    interface Inner {
        int innerSize();

        Deep deep();
    }

    interface Deep {
        int deepSize();
    }
}

// The three forms a link is sure for, and what takes a type out of them.

@Validated
@Deprecated
@ConfigurationProperties("plain")
class Plain {
    private String url;
    private String other;
    private boolean isActive;

    Plain() {
    }

    public void setUrl(String url) {
    }

    public void setActive(boolean active) {
    }
}

@ConfigurationProperties("compact")
record Compact(String name) {
    Compact {
    }
}

@ConfigurationProperties("data")
@Data
class WithData {
    private final String fixed;
    private String open;
    private boolean isActive;
}

@ConfigurationProperties("required")
@RequiredArgsConstructor
@Setter
class Required {
    private final String fixed;
    private String open;
}

@ConfigurationProperties("noargs")
@NoArgsConstructor
@Data
class NoArgs {
    private String open;

    NoArgs(String open) {
    }
}

@ConfigurationProperties("bindclass")
class Bound {
    private String host;

    @ConstructorBinding
    Bound() {
    }

    public void setHost(String host) {
    }
}

@ConfigurationProperties("bindrec")
record BoundRec(String host) {
    @ConstructorBinding
    BoundRec {
    }
}

@ConfigurationProperties("hidden")
class Hidden {
    @Setter(AccessLevel.PRIVATE)
    private String key;
}

@ConfigurationProperties("built")
@Builder
class Built {
    private String key;
}

@Component
@Data
@Accessors(chain = true)
@ConfigurationProperties("chain")
class Chained {
    private String key;
}

@ManagedBean
@ConfigurationProperties("managed")
class Managed {
    private String key;

    public void setKey(String key) {
    }
}

@ConfigurationProperties("injected")
class Injected {
    private String key;

    @Inject
    public void setKey(String key) {
    }
}

@ConfigMapping(prefix = "mapped")
abstract class NoInterface {
    public abstract String key();
}

// A component whose own constructor takes what Lombok also sets.
@Component
@Data
@NoArgsConstructor
@ConfigurationProperties("autow")
class Autow {
    private String key;

    Autow(String key) {
    }
}

// What Spring binds in another way than the text of a setter class or of a nested type says.

@ConfigurationProperties("types")
class OtherType {
    private String url;

    public void setUrl(int url) {
    }
}

@ConfigurationProperties("over")
class Overloaded {
    private int size;

    public void setSize(int size) {
    }

    public void setSize(String size) {
    }
}

class Holder {
    @ConfigurationProperties("secret")
    private record Secret(String name) {
    }
}

@ConfigurationProperties("opt")
record Optionals(Optional<Server> server, Server direct, Map<String, String> tags, List<String> names) {
    record Server(String host) {
    }
}

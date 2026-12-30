package bind;

import java.time.Clock;
import java.util.Map;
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

    static class Http {
        private final Timeout timeout = new Timeout();

        public Timeout getTimeout() {
            return timeout;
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

    void setOpen(int open) {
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

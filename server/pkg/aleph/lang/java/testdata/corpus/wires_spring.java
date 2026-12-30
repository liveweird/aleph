package shop;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;

interface Alone {}

@Component
@Profile("CANARY")
class OnlyOne implements Alone {}

interface Several {}

@Primary
@Component("CANARY-first")
class First implements Several {}

@Component
class Second implements Several {}

interface Handler<T> {}

@Component
class TextHandler implements Handler<String> {}

interface Nobody {}

@Component
abstract class Unfinished implements Nobody {}

class Around {
    @Component
    class Inner implements Nobody {}

    @Component
    private static class Nested implements Hidden {}
}

interface Hidden {}

@Service
class ByConstructor {
    ByConstructor(Alone alone, @Value("${app.none}") Second value, Hidden hidden, Nobody nobody, String text) {
    }
}

@Service
class TwoConstructors {
    TwoConstructors(Alone alone) {
    }

    TwoConstructors() {
    }
}

@Service
class EitherConstructor {
    @Autowired(required = false)
    EitherConstructor(Alone alone) {
    }

    @Autowired(required = false)
    EitherConstructor(Alone alone, OnlyOne same) {
    }
}

class NoBean {
    NoBean(Alone alone) {
    }
}

class ByField {
    @Autowired
    private Alone alone;
    @Autowired
    private Several several;
    @Autowired
    @Qualifier("second")
    private Several named;
    @Autowired
    private Handler<String> generic;
    @Autowired
    private static Alone nothing;
    private Alone plain;

    @Autowired
    void set(Alone one, Several other) {
    }
}

@Component
class Holders {
    Holders(
        List<Several> list, Map<String, Alone> map, Optional<Alone> optional, ObjectProvider<OnlyOne> provider,
        Alone[] array, Class<OnlyOne> type, List<? extends Hidden> bounded
    ) {
    }
}

interface Made {}

class MadeHere implements Made {}

@Configuration
class Factory {
    private final Alone alone;

    Factory(Alone alone) {
        this.alone = alone;
    }

    @Bean
    Made made(Alone given) {
        return new MadeHere();
    }

    @Bean
    Runnable outside(Made made) {
        return () -> {};
    }
}

@Component
class AsksForMade {
    AsksForMade(Made made, MadeHere here, Runnable outside) {
    }
}

interface Decorated {}

@Component
class Plain implements Decorated {}

@Component
class Wrapper implements Decorated {
    Wrapper(Decorated inner) {
    }
}

@Component
class Itself {
    @Autowired
    private Itself self;
}

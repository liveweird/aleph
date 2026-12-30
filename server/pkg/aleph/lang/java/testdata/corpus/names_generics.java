// What a value of a generic type gives, as far as the written types show it.
package shop.names;

import java.util.List;
import java.util.Optional;

class Box<T> {
    T item;

    T get() {
        return item;
    }

    <R extends Base> R as(Class<R> type) {
        return null;
    }
}

class Full extends Box<Base> {
}

class Generics {
    <B extends Base> void run(Box<Base> box, Full full, B bound, List<Box<Base>> boxes, Optional<Base> maybe) {
        box.get().run();
        box.item.reset();
        full.get().run();
        bound.run();
        box.as(Base.class).run();
        boxes.get(0).get().run();
        maybe.map(Base::toString).get();
        boxes.stream().map(b -> b.get()).forEach(Base::run);
        for (Box<Base> each : boxes) {
            each.get().run();
        }
        for (var each : boxes) {
            each.get();
        }
        this.<String>chosen("a");
    }

    <S> S chosen(S value) {
        return value;
    }
}

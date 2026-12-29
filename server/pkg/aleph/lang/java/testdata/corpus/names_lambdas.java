// A function written in place where a type stands for a function: an interface of the repository
// that promises one method, or an interface of the JDK.
package shop.lambdas;

import java.util.Comparator;
import java.util.List;
import java.util.function.BiConsumer;
import java.util.function.BiFunction;
import java.util.function.BinaryOperator;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.IntConsumer;
import java.util.function.ObjIntConsumer;
import java.util.function.Predicate;
import java.util.function.Supplier;
import java.util.function.ToIntFunction;
import java.util.function.UnaryOperator;

class Item {
    void ship() {
    }

    int weight() {
        return 0;
    }
}

class Special extends Item {
    void polish() {
    }
}

class Query {
    Query addParameter(int value) {
        return this;
    }

    void execute() {
    }
}

interface QueryFunction<R> {
    R apply(Query query) throws Exception;
}

interface Handler<T> {
    void handle(T item);
}

interface Visitor {
    void visit(Item first, Special second);
}

interface Base {
    void on(Item item);
}

interface Child extends Base {
    default void after() {
    }

    static void before() {
    }
}

interface Again extends Base {
    @Override
    void on(Item item);
}

interface Compared extends Comparator<Item> {
}

interface Written {
    boolean equals(Object other);

    int hashCode();

    String toString();

    void on(Item item);
}

interface Match {
    boolean equals(Special other);
}

interface Parent<T> {
    void take(T value);
}

interface OfItems extends Parent<Item> {
}

interface Many {
    void all(Item... items);
}

interface Each {
    void each(List<Item> items);
}

interface Batch<T> {
    void all(List<T> items);
}

class Database {
    <R> R withStatement(String sql, QueryFunction<R> function) {
        return null;
    }

    static <T> void each(List<T> items, Handler<T> handler) {
    }

    static <T extends Item> void bounded(Handler<T> handler) {
    }

    void items(Handler<Item> handler) {
    }

    void below(Handler<? super Item> handler) {
    }

    void above(Handler<? extends Item> handler) {
    }

    void lists(Handler<List<Item>> handler) {
    }

    void raw(Handler handler) {
    }

    void visit(Visitor visitor) {
    }

    void child(Child child) {
    }

    void again(Again again) {
    }

    void compared(Compared compared) {
    }

    void written(Written written) {
    }

    void match(Match match) {
    }

    void parent(OfItems items) {
    }

    void many(Many many) {
    }

    void listed(Each each) {
    }

    void batch(Batch<Item> batch) {
    }

    void batchBelow(Batch<? super Item> batch) {
    }

    void steps(Base... steps) {
    }

    void two(Base base) {
    }

    void two(Visitor visitor) {
    }
}

class Job {
    Job(Handler<Special> handler) {
    }
}

class Crate<T> {
    void open(Handler<T> handler) {
    }

    <T> void other(Handler<T> handler) {
    }

    void inside() {
        open(a -> a.toString());
    }
}

class Outside {
    void consumer(Consumer<Item> function) {
    }

    void least(Consumer<? super Item> function) {
    }

    void most(Consumer<? extends Item> function) {
    }

    void function(Function<Item, Special> function) {
    }

    void pair(BiConsumer<Item, Special> function) {
    }

    void two(BiFunction<Item, ? super Special, String> function) {
    }

    void test(Predicate<? super Special> function) {
    }

    void unary(UnaryOperator<Item> function) {
    }

    void binary(BinaryOperator<Special> function) {
    }

    void order(Comparator<? super Item> function) {
    }

    void measure(ToIntFunction<Item> function) {
    }

    void counted(ObjIntConsumer<Item> function) {
    }

    void number(IntConsumer function) {
    }

    void supply(Supplier<Item> function) {
    }

    void raw(Consumer function) {
    }

    <T> void any(List<T> items, Consumer<? super T> function) {
    }
}

// An interface of the repository that is named like one of the JDK is not that one.
class Named {
    interface Consumer<T> {
        void accept(Special other);
    }

    void use(Consumer<Item> function) {
    }

    void run() {
        use(a -> a.polish());
    }
}

class Lambdas {
    void of(Database db, List<Item> list, List<Special> specials) throws Exception {
        db.withStatement("a", a -> a.addParameter(1).addParameter(2));
        db.withStatement("b", (b) -> {
            b.execute();
            return 1;
        });
        db.withStatement("c", (Query c) -> c.addParameter(1));
        Database.each(list, d -> d.toString());
        Database.bounded(e -> e.toString());
        db.items(f -> f.ship());
        db.below(g -> g.ship());
        db.above(h -> h.ship());
        db.lists(i -> i.get(0).ship());
        db.raw(j -> j.toString());
        db.visit((k, l) -> l.polish());
        db.child(m -> m.ship());
        db.again(n -> n.ship());
        db.compared((o, p) -> o.weight() - p.weight());
        db.written(q -> q.ship());
        db.match(r -> r.weight() > 0);
        db.parent(s -> s.toString());
        db.many(t -> t.clone());
        db.listed(u -> u.get(0).ship());
        db.batch(all -> all.get(0).ship());
        db.batchBelow(some -> some.get(0).toString());
        db.steps(v -> v.ship(), w -> w.ship());
        db.two(x -> x.ship());
        db.items((Item y) -> y.ship());
        new Job(z -> z.polish());
    }

    void crates(Crate<Special> crate, Crate<?> unknown, Crate raw) {
        crate.open(a -> a.polish());
        unknown.open(b -> b.toString());
        raw.open(c -> c.toString());
        crate.other(d -> d.toString());
    }

    void outside(Outside out, List<Special> specials) {
        out.consumer(a -> a.ship());
        out.least(b -> b.ship());
        out.most(c -> c.ship());
        out.function(d -> {
            d.ship();
            return null;
        });
        out.pair((e, f) -> f.polish());
        out.two((g, h) -> g.weight() + "" + h);
        out.test(i -> i.weight() > 0);
        out.unary(j -> j.weight() > 0 ? j : j);
        out.binary((k, l) -> {
            k.polish();
            return l;
        });
        out.order((m, n) -> m.weight() - n.weight());
        out.measure(o -> o.weight());
        out.counted((p, q) -> p.ship());
        out.number(r -> Math.abs(r));
        out.supply(() -> new Item());
        out.raw(s -> s.toString());
        out.any(specials, t -> t.toString());
    }

    void notPassed(Database db) {
        Handler<Item> kept = a -> a.ship();
        db.items(kept);
    }
}

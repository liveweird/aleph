// What is known of a call whose overload is not told, of the constructor a function is passed to, and
// of type arguments one of which has no type here.
package shop.chains;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.function.BinaryOperator;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.UnaryOperator;
import other.lib.Moment;
import other.lib.Outside;

class Order {
    void ship() {
    }

    void close() {
    }

    int length() {
        return 0;
    }

    Refund refund() {
        return null;
    }
}

class Refund {
    void ship() {
    }

    void close() {
    }
}

class Query {
    Query add(String value) {
        return this;
    }

    Query add(Moment value) {
        return this;
    }

    Query add(int value) {
        return this;
    }

    Order mixed(Moment value) {
        return null;
    }

    Refund mixed(int value) {
        return null;
    }

    void run() {
    }
}

record Rule(Consumer<Order> step, String name) {
    Rule(Consumer<Refund> step) {
        this(order -> { }, "");
    }
}

class Job {
    Job(Consumer<Order> step) {
    }

    Job(Consumer<Refund> step, int count) {
    }
}

class Pile<T> {
    T top() {
        return null;
    }
}

interface Handler<T extends Order> {
    void handle(T one);
}

class Chains {
    void queries(Query query, String text, Outside outside) {
        query.add(text).run();
        query.add(outside.value()).run();
        query.add(outside.value()).add(text).run();
        query.mixed(outside.value()).ship();
    }

    void heads() {
        new Rule(a -> a.ship(), "a");
        new Rule(b -> b.ship());
        new Job(c -> c.ship());
        new Job(d -> d.ship(), 1);
    }

    void places() {
        record Row(String name, int length) {
        }
        Comparator.<Row, String>comparing(a -> "" + a.length());
        Comparator.<int[], Order>comparing(b -> null, (c, d) -> 0);
        new HashMap<Outside.Gone, Order>().keySet().iterator().next().ship();
        new HashMap<Outside.Gone, Order>().get(null).ship();
    }

    void created() {
        var orders = new ArrayList<Order>();
        orders.get(0).ship();
        var pile = new Pile<Refund>();
        pile.top().ship();
        var open = new ArrayList<>(orders);
        open.get(0).ship();
    }

    void bounded(Order order) {
        handles(a -> a.ship());
        atMost(b -> b.ship());
    }

    void handles(Handler<Order> handler) {
    }

    void atMost(Handler<? extends Serializable> handler) {
    }

    void applied(Function<Order, Refund> turn, UnaryOperator<Order> same, BinaryOperator<Refund> two, Order order) {
        turn.apply(order).ship();
        same.apply(order).ship();
        two.apply(null, null).ship();
    }

    void later(CompletableFuture<Order> future) {
        future.thenApply(a -> a.refund()).join().ship();
        future.thenAccept(b -> b.ship());
        future.thenCompose(c -> later(c)).join().ship();
        future.whenComplete((d, failure) -> d.ship()).join().ship();
        future.handle((e, failure) -> e.refund()).join().ship();
        future.exceptionally(failure -> null).join().ship();
        CompletableFuture.supplyAsync(() -> new Refund()).join().ship();
    }

    CompletableFuture<Refund> later(Order order) {
        return null;
    }
}

class Ticket {
    void ship() {
    }
}

class Jobs {
    Ticket submit(Runnable work) {
        return null;
    }

    void run() {
    }
}

interface Kept<T extends Serializable> {
    void keep(T one);
}

class Stored implements Serializable {
    void ship() {
    }
}

class Late {
    void beside(CompletableFuture<Order> future, CompletableFuture<Jobs> running, Jobs jobs, Executor executor) {
        running.thenAcceptAsync(a -> { }, work -> work.run());
        future.thenApplyAsync(Order::refund, jobs::submit).join().ship();
        CompletableFuture.supplyAsync(() -> new Refund(), jobs::submit).join().ship();
        future.thenApplyAsync(b -> b.refund(), executor).join().ship();
    }

    void add(List<Order> orders) {
    }

    void add(Collection<? extends Order> orders) {
    }

    void fill(List<? extends Order> more) {
        add(more);
    }

    void wide(List<Order> orders) {
        orders.stream().<Refund>map(c -> new Loud()).findFirst().get().ship();
        kept(d -> d.ship());
    }

    void kept(Kept<Stored> kept) {
    }
}

class Loud extends Refund {
    @Override
    void ship() {
    }
}

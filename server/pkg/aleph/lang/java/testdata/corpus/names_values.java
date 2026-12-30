// What comes out of a collection, a stream or an Optional of the JDK has the type that the type
// arguments name, and a function passed to one of them is handed it.
package shop.values;

import static java.util.Objects.requireNonNull;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.PriorityQueue;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.Stream;

class Item {
    void ship() {
    }

    String code() {
        return "";
    }

    int weight() {
        return 0;
    }

    Item next() {
        return this;
    }

    List<Item> parts() {
        return null;
    }

    Stream<Item> spares() {
        return null;
    }
}

class Special extends Item {
    void polish() {
    }
}

class Over {
    static Item pick(Item item) {
        return item;
    }

    static Special pick(Special special) {
        return special;
    }
}

class Copy {
    Copy(Item item) {
    }

    void copied() {
    }
}

record Packed(Item item) {
}

// Its `toString` of a number is not the one that a function of one value means.
class Label {
    Special toString(int width) {
        return null;
    }
}

// Types of the repository that are named like ones of the JDK are not those.
class Own {
    interface Visit {
        void at(Special special);
    }

    static class Optional<T> {
        Special get() {
            return null;
        }

        void ifPresent(Visit visit) {
        }
    }

    void use(Optional<Item> own) {
        own.get().polish();
        own.ifPresent(a -> a.polish());
    }
}

class Scale {
    void take(long amount) {
    }

    void take(Object amount) {
    }
}

class Shelf {
    Special get(int place) {
        return null;
    }

    Shelf stream() {
        return this;
    }

    Shelf map(Item item) {
        return this;
    }
}

class Basket extends ArrayList<Item> {
}

class Values {
    void items(List<Item> list, ArrayDeque<Item> deque, PriorityQueue<Item> queue, LinkedList<Item> linked) {
        list.get(0).ship();
        list.getFirst().ship();
        list.getLast().ship();
        deque.pop().ship();
        deque.removeLast().ship();
        queue.poll().ship();
        queue.peek().ship();
        linked.element().ship();
        list.iterator().next().ship();
        list.subList(0, 1).get(0).ship();
        list.reversed().getFirst().ship();
        for (var each : list) {
            each.ship();
        }
        for (var each : list.subList(0, 1)) {
            each.ship();
        }
    }

    void streams(List<Item> list, Set<Special> set) {
        list.forEach(a -> a.ship());
        list.removeIf(b -> b.weight() > 0);
        list.sort((c, d) -> c.code().compareTo(d.code()));
        list.replaceAll(e -> e.next());
        list.stream().filter(f -> f.weight() > 0).forEach(g -> g.ship());
        list.stream().map(h -> h.next()).forEach(i -> i.ship());
        list.stream().anyMatch(j -> j.weight() > 0);
        list.stream().noneMatch(k -> k.weight() > 0);
        list.stream().allMatch(l -> l.weight() > 0);
        list.stream().flatMap(m -> m.spares()).forEach(n -> n.ship());
        list.stream().flatMap(o -> o.parts().stream()).forEach(p -> p.ship());
        list.stream().mapToInt(q -> q.weight()).sum();
        list.stream().sorted((r, s) -> r.weight() - s.weight()).findFirst().ifPresent(t -> t.ship());
        list.stream().min((u, v) -> u.weight() - v.weight()).get().ship();
        list.stream().max((w, x) -> w.weight() - x.weight()).orElseThrow().ship();
        list.stream().peek(y -> y.ship()).toList().get(0).ship();
        set.stream().distinct().limit(2).findAny().get().polish();
        Stream.of(new Special()).findFirst().get().polish();
    }

    void optionals(Optional<Item> found, Optional<Special> special) {
        found.get().ship();
        found.orElseThrow().ship();
        found.orElse(null).ship();
        found.orElseGet(() -> new Item()).ship();
        found.ifPresent(a -> a.ship());
        found.filter(b -> b.weight() > 0).get().ship();
        found.map(c -> c.next()).get().ship();
        found.flatMap(d -> d.parts().stream().findFirst()).get().ship();
        found.stream().forEach(e -> e.ship());
        Optional.of(new Special()).get().polish();
        Optional.ofNullable(new Special()).map(f -> f.next()).get().ship();
        special.or(() -> Optional.empty()).get().polish();
    }

    void maps(Map<String, Item> map, HashMap<Item, Special> hash, TreeMap<String, Item> tree) {
        map.get("a").ship();
        map.getOrDefault("a", null).ship();
        map.put("a", null).ship();
        map.values().forEach(a -> a.ship());
        hash.keySet().forEach(b -> b.ship());
        hash.values().iterator().next().polish();
        for (var entry : map.entrySet()) {
            entry.getValue().ship();
        }
        for (Map.Entry<Item, Special> entry : hash.entrySet()) {
            entry.getKey().ship();
            entry.getValue().polish();
        }
        map.entrySet().removeIf(c -> c.getValue().weight() > 0);
        map.forEach((d, e) -> e.ship());
        hash.forEach((f, g) -> g.polish());
        map.computeIfAbsent("a", h -> new Item()).ship();
        map.compute("a", (i, j) -> j.next()).ship();
        map.computeIfPresent("a", (k, l) -> l.next()).ship();
        map.merge("a", new Item(), (m, n) -> n.next()).ship();
        map.replaceAll((o, p) -> p.next());
        tree.firstEntry().getValue().ship();
    }

    void holders(AtomicReference<Item> held, Supplier<Special> made) {
        held.get().ship();
        made.get().polish();
    }

    void made(Special special, Item item, Item[] array) {
        List.of(special).get(0).polish();
        List.of(special, item).get(0).ship();
        Set.of(special).iterator().next().polish();
        Arrays.asList(special).get(0).polish();
        Arrays.asList(special, special).get(0).polish();
        Arrays.asList(array).get(0).ship();
        List.of(array).get(0).ship();
        Stream.of(array).findFirst().get().ship();
        Objects.requireNonNull(special).polish();
        requireNonNull(special).polish();
    }

    void wild(List<? extends Item> below, List<? super Item> above, List<?> any, List raw, Optional<? super Item> other) {
        below.get(0).ship();
        above.get(0).toString();
        above.forEach(a -> a.toString());
        any.get(0).hashCode();
        any.forEach(b -> b.hashCode());
        raw.get(0).hashCode();
        for (var each : above) {
            each.toString();
        }
        other.get().toString();
    }

    void notTold(List<Item> list, Map<String, Item> map, Basket basket, Shelf shelf) {
        var empty = new ArrayList<>();
        empty.get(0).toString();
        list.remove(0).ship();
        map.remove("a").ship();
        list.stream().collect(Collectors.toList()).get(0).ship();
        list.stream().reduce((a, b) -> a).get().ship();
        ((Item) list.toArray()[0]).ship();
        basket.get(0).ship();
        basket.forEach(c -> c.ship());
        shelf.get(0).polish();
        shelf.stream().map(new Item()).stream();
        Comparator.comparing(d -> d.toString());
    }

    void boxed(Scale scale, List<Integer> numbers, Optional<Item> found, Item item) {
        scale.take(numbers.get(0));
        scale.take(List.of(1).get(0));
        scale.take(Stream.of(2).findFirst().get());
        scale.take(Optional.of(3).get());
        scale.take(Objects.requireNonNull(4));
        scale.take(found.map(a -> a.weight()).get());
        found.map(b -> b.weight()).ifPresent(c -> scale.take(c));
        scale.take(item.weight());
    }

    void referred(List<Item> list, Optional<Item> found) {
        list.stream().map(Item::next).forEach(a -> a.ship());
        list.stream().map(Over::pick).forEach(b -> b.ship());
        list.stream().map(Item::parts).findFirst().get().get(0).ship();
        list.stream().flatMap(Item::spares).forEach(c -> c.ship());
        list.stream().map(this::special).forEach(d -> d.polish());
        found.map(Item::next).get().ship();
        found.map(Copy::new).get().copied();
    }

    void parted(List<Packed> packed) {
        packed.stream().map(Packed::item).forEach(a -> a.ship());
        packed.stream().map(b -> b.item()).forEach(c -> c.ship());
        packed.get(0).item().ship();
    }

    void labelled(Optional<Label> label) {
        label.map(Label::toString).get().length();
    }

    Special special(Item item) {
        return null;
    }

    void compared(List<Item> list) {
        list.sort(Comparator.<Item>comparing(a -> a.code()));
        list.sort(Comparator.<Item, String>comparing(b -> b.code(), (c, d) -> c.compareTo(d)));
        list.sort(Comparator.comparingInt((Item e) -> e.weight()));
    }

    void concurrent(ConcurrentHashMap<String, Item> map) {
        map.keySet().forEach(a -> a.length());
        map.values().forEach(b -> b.ship());
        map.forEach((c, d) -> d.ship());
        map.forEach(1, (e, f) -> f.next(), g -> g.ship());
    }
}

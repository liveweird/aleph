// Where each name a body binds is in scope. Every name called `field` is a field of the class.
package shop.names;

import java.util.List;
import java.util.function.Function;

class Scopes<P> {
    Object field;
    String x, y, t, u, v, w;
    int i, n;

    <Q> void parameters(P one, Q two, int... rest) {
        rest.clone();
        one.hashCode();
        two.hashCode();
    }

    void declared(Object o, List<String> items) throws Exception {
        int a = a0 + 1;
        var b = "text";
        b.length();
        int[] c = new int[a], d[];
        for (int i = 0, n = 4; i < n; i++) {
            d = new int[i][n];
        }
        i = n;
        for (String x : items) {
            x.length();
        }
        for (var y : c) {
            f(y);
        }
        try (var t = open(); AutoCloseable u = t) {
            t.close();
        } catch (IllegalStateException | IllegalArgumentException v) {
            v.getMessage();
        }
        v = t;
        items.forEach(w -> w.length());
        w = null;
        Function<String, Integer> typed = (String s) -> s.length();
        items.stream().map((var each) -> each.trim()).map((q) -> q.length());
    }

    void matched(Object o) {
        if (o instanceof String x && x.length() > 0) {
            x.trim();
        }
        x.trim();
        if (!(o instanceof String y)) {
            return;
        }
        y.trim();
        boolean both = o instanceof String t ? t.isEmpty() : t.isEmpty();
        while (o instanceof String u) {
            u.trim();
        }
        u.trim();
    }

    void doubted(Object o, boolean flag) {
        if (flag || !(o instanceof String v)) {
            return;
        }
        v.trim();
        if (!!(o instanceof String w)) {
            w.trim();
        }
        w.trim();
        do {
            flag = !flag;
        } while (!(o instanceof String t));
        t.trim();
    }

    int switched(Object o, Colour colour, String word) {
        switch (colour) {
            case RED:
                return 1;
            case GREEN, Colour.BLUE:
                break;
            default:
                break;
        }
        switch (word) {
            case FIXED -> f(1);
            default -> {
            }
        }
        return switch (o) {
            case String x when x.length() > 0 -> x.length();
            case Pair(String y, var n) -> y.length() + n.hashCode();
            case Pair(Pair(var t, var u), Object v) when t instanceof String w -> w.length();
            case Integer i -> i;
            default -> x.length();
        };
    }

    void local() {
        Held.make();
        class Held {
            String x;

            static void make() {
            }

            void use() {
                x = "held";
            }
        }
        Held.make();
        new Held().use();
        String kept = "kept";
        Runnable run = new Runnable() {
            String field = kept;

            public void run() {
                field.trim();
                kept.trim();
                y = field;
            }
        };
        run.run();
    }

    static final String FIXED = "fixed";

    enum Colour {
        RED, GREEN, BLUE
    }

    record Pair(Object left, Object right) {
    }
}

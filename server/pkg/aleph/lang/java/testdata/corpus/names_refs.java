// The forms of a method reference.
package shop.names;

import java.util.ArrayList;
import java.util.function.Function;
import java.util.function.IntFunction;
import java.util.function.Supplier;

class Refs extends Base {
    private final Base other = new Base();

    void run(Members members) {
        Runnable a = Base::make;
        Runnable b = members::run;
        Runnable c = this::run;
        Runnable d = super::reset;
        Supplier<Refs> e = Refs::new;
        Supplier<Object> f = ArrayList<String>::new;
        IntFunction<int[]> g = int[]::new;
        IntFunction<Refs[]> h = Refs[]::new;
        Function<String, Integer> i = String::length;
        Runnable j = other::run;
        Supplier<Object> k = java.util.LinkedList::new;
        Runnable l = Refs.super::run;
        Supplier<Object> m = Refs.Held::new;
    }

    static class Held {
    }
}

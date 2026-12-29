package sample;

import java.util.Comparator;
import java.util.function.BiFunction;
import java.util.function.Function;

class Lambdas {
    Function<Integer, Integer> twice = x -> x * 2;
    BiFunction<Integer, Integer, Integer> add = (a, b) -> a + b;
    Function<String, Integer> length = String::length;
    Function<Integer, int[]> array = int[]::new;

    void run(java.util.List<String> names) {
        names.stream().map((String name) -> {
            return name.trim();
        }).sorted(Comparator.comparing(String::length).thenComparing(Function.identity()))
          .forEach(System.out::println);
        Runnable task = new Runnable() {
            @Override
            public void run() {
                names.clear();
            }
        };
        Supplier<Lambdas> make = Lambdas::new;
    }
}

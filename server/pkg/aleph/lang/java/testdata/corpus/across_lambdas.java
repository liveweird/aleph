// What Java passes to the functions of `passed_types.kt`: a function stands for a `fun interface`
// and for an interface of the JDK. javac also takes one for any other interface of Kotlin with one
// method, which is not followed.
package shop.lambdas;

class Weighed {
    void take(long amount) {
    }

    void take(Object amount) {
    }
}

class AcrossLambdas {
    void use(Walker walker) {
        walker.walk(a -> a.ship());
        walker.consume(b -> b.ship());
        walker.least(c -> c.ship());
        walker.plain(d -> d.ship());
        walker.numbers(e -> new Weighed().take(e));
        walker.counted(f -> new Weighed().take(f));
    }
}

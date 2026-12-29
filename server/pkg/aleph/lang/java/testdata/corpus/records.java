package shop;

import java.util.List;

public record Money(long cents, String currency) implements Comparable<Money> {
    public static final Money ZERO = new Money(0, "EUR");

    public Money {
        if (cents < 0) {
            throw new IllegalArgumentException();
        }
    }

    public Money(long cents) {
        this(cents, "EUR");
    }

    public long cents() {
        return cents;
    }

    public int compareTo(Money other) {
        return Long.compare(cents, other.cents);
    }

    public record Rate<T>(T unit, @Deprecated int... steps) {
        Rate {
        }
    }
}

record Explicit(List<String> names, int count[]) {
    Explicit(List<String> names, int[] count) {
        this.names = names;
        this.count = count;
    }
}

// What the compiler writes for records and enums, and what is written in its place.
package shop.names;

record Plain(int left, String right) {
}

record Compact(long cents, String currency) {
    Compact {
        if (cents < 0) {
            throw new IllegalArgumentException(currency);
        }
        currency = currency.trim();
    }

    Compact(long cents) {
        this(cents, "EUR");
    }

    @Override
    public String currency() {
        return currency;
    }
}

record Explicit(int[] counts, String... names) {
    Explicit(int[] counts, String... names) {
        this.counts = counts;
        this.names = names;
    }
}

enum Step implements Named {
    FIRST(1) {
        @Override
        public String named() {
            return name() + ordinal();
        }
    },
    LAST(2);

    final int at;

    Step(int at) {
        this.at = at;
    }
}

interface Named {
    default String named() {
        return fallback();
    }

    static String fallback() {
        return "none";
    }
}

class Made {
    void run() {
        Plain plain = new Plain(1, "a");
        plain.left();
        plain.right().length();
        Compact compact = new Compact(2L);
        compact.cents();
        new Explicit(new int[0], "one").counts();
        Step.values();
        Step.valueOf("FIRST").ordinal();
        Step.FIRST.named();
        Named.fallback();
        switch (Step.LAST) {
            case FIRST -> run();
            case LAST -> run();
        }
    }
}

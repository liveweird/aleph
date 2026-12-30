// Overloads that arity, literals, widening, boxing and the variable number of arguments tell apart.
package shop.names;

import shop.far.Printer;

class Overloads extends Printer {
    void f(int value) {
    }

    void f(long value) {
    }

    void f(Integer value) {
    }

    void f(Object value) {
    }

    void arity() {
    }

    void arity(int one, int two) {
    }

    void many(String... values) {
    }

    void many(String first) {
    }

    void act(Runnable task) {
    }

    void act(int number) {
    }

    void text(String value) {
    }

    void text(char value) {
    }

    void run(byte small, char letter, float part, double whole, boolean yes, Object unknown) {
        f(1);
        f(1L);
        f(-1);
        f(small);
        f(letter);
        f(Integer.valueOf(1));
        f("one");
        f(null);
        f(1 + 2);
        f(yes ? 1 : 2);
        f((long) whole);
        f(this);
        arity();
        arity(1, 2);
        many("one");
        many("one", "two");
        many();
        act(() -> {
        });
        act(this::arity);
        act(2);
        text('c');
        text("s");
        text("""
                block""");
        f(part > 0);
        f(2.0f);
        f(2.0);
        f(Object.class);
        f(new Overloads());
        print("inherited");
        emit(1);
        f(unknown);
        missing(unknown);
    }
}

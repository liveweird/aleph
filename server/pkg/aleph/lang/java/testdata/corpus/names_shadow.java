// Names that a type declared in a method, a type taken over through a value and an annotation hide.
package shop.shadow;

class Key {
    void run() {}
}

class Id {
    void run() {}
}

class Part {
    void run() {}
}

class Whole {
    class Part {
        void run() {}
    }
}

@java.lang.annotation.Target(java.lang.annotation.ElementType.TYPE_USE)
@interface Checked {
}

@interface Route {
    String value();
}

class Item {
}

enum Colour {
    RED,
    GREEN
}

class Shadow {
    static final String PATH = "/shadow";

    void records(Id id) {
        record Pair(Key id) {
            void show() {
                id.run();
            }
        }
    }

    void enums(Id id, Id first) {
        enum Held {
            first;

            private final Key id = new Key();

            void show() {
                id.run();
                first.toString();
            }
        }
    }

    void interfaces(Id id) {
        interface Named {
            Key id = new Key();

            default void show() {
                id.run();
            }
        }
    }

    void through(Whole whole) {
        whole.new Part() {
            void show() {
                super.run();
            }
        };
    }

    <T> void bar() {
    }

    void arguments() {
        Runnable run = this::<Item>bar;
        Object made = new @Checked Item();
    }

    @Route(Shadow.PATH)
    void route(String PATH) {
    }

    void picked(Colour colour, int RED) {
        switch (colour) {
            case RED -> {
            }
            default -> {
            }
        }
    }

    void limited(int value) {
        final int LIMIT = 3;
        switch (value) {
            case LIMIT -> {
            }
            default -> {
            }
        }
    }

    void made(Whole whole) {
        Object part = whole.new Part();
    }
}

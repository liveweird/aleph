package shop;

import java.util.function.Supplier;

class Makers {
    private final Runnable kept = new Runnable() {
        @Override
        public void run() {
        }
    };

    void build(Outer outer) {
        Runnable first = new Runnable() {
            public void run() {
            }
        };
        Runnable second = new Runnable() {
            public void run() {
            }
        };
        outer.new Inner<String>(1) {
            int count;
        };
        Supplier<Object> later = () -> new Object() {
            class Held {
            }
        };
        class Local {
            void go() {
            }
        }
        record Pair(int a) {
        }
        enum Mode {
            ON
        }
        interface Step {
        }
    }

    Runnable chosen = () -> {
        class InField {
        }
    };

    enum Kind {
        ONE(new Object() {
            public String toString() {
                return "one";
            }
        });

        Kind(Object label) {
        }
    }
}

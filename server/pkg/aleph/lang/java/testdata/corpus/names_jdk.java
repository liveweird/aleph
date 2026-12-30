// What an enum, a record and an annotation type take over from the JDK, beside names of the class
// around them.
package shop.names;

class Around {
    static void log() {
    }

    static int ordinal() {
        return 0;
    }

    static final String label = "around";

    enum Mode {
        ON {
            @Override
            void run() {
                log();
                ordinal();
                toString();
                label.length();
            }
        };

        abstract void run();

        void each() {
            log();
            values();
            compareTo(ON);
            name();
        }
    }

    record Pair(int left) {
        void show() {
            log();
            hashCode();
            ordinal();
            left();
        }
    }

    @interface Note {
        String value();

        int SIZE = ordinal();
    }

    void use(Mode mode, Pair pair, Note note) {
        mode.ordinal();
        Mode.ON.compareTo(mode);
        Mode.valueOf("ON").name();
        pair.hashCode();
        pair.left();
        note.value();
        note.annotationType();
    }
}

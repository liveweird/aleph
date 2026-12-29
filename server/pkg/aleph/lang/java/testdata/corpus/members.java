// Visibility, abstractness and what needs no instance or can change, as written and as the holder says.
package shop;

public abstract class Account {
    public static final int LIMIT = 10;
    protected long counter;
    private int[] a, b[];
    String name, label = "x";
    volatile static Object shared;

    public abstract void close();

    protected void open() {
    }

    final void seal() {
    }

    private void hide() {
    }

    static void make() {
    }

    native void touch();

    @Override
    public String toString() {
        return name;
    }

    interface Port {
        int MAX = 10, MIN = 1;

        void send();

        default void retry() {
        }

        static Port none() {
            return null;
        }

        private void log() {
        }

        class Helper {
            void help() {
            }
        }
    }

    public static final class Sealed {
        void stay() {
        }
    }

    record Pair(int left, int right) {
        static int count;

        int sum() {
            return left + right;
        }
    }

    private class Inner {
    }
}

class Plain {
    void run() {
    }
}

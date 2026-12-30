package sample.shop;

import java.util.List;
import java.util.*;
import static java.util.Objects.requireNonNull;

public abstract class Order<T extends Comparable<T>> extends Base implements Named, java.io.Serializable {
    private static final long serialVersionUID = 1L;
    protected int[] counts, more[];
    volatile Object lock = new Object();

    static {
        System.loadLibrary("none");
    }

    {
        counts = new int[] { 1, 2, 3 };
    }

    public Order() {
        this(0);
    }

    Order(int first) {
        super();
    }

    public abstract String name();

    public static <E> List<E> of(E... items) {
        return List.of(items);
    }

    static native synchronized void touch() throws java.io.IOException, InterruptedException;

    public interface Visitor<R> {
        int MAX = 10;

        R visit(Order<?> order);

        default void done() {
        }

        private static void help() {
        }
    }

    enum Color {
        RED(1), GREEN(2) {
            @Override
            int code() {
                return 0;
            }
        };

        private final int code;

        Color(int code) {
            this.code = code;
        }

        int code() {
            return code;
        }
    }

    public record Line(String item, int count) implements Named {
        public Line {
            requireNonNull(item);
        }

        public static final Line NONE = new Line("", 0);
    }

    public sealed interface Shape permits Circle, Square {
    }

    final class Circle implements Shape {
    }

    non-sealed class Square implements Shape {
    }
}

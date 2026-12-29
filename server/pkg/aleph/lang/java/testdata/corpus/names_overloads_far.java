// Overloads of another package, one of which only its own package can call.
package shop.far;

public class Printer {
    public void print(Object value) {
    }

    void print(String value) {
    }

    public static void emit(long value) {
    }

    public static void emit(Object value) {
    }
}

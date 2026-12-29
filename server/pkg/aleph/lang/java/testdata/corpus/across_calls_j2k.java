// What Kotlin uses of what Java declares.
package shop.across;

import java.util.List;

public class Service {
    public static final int LIMIT = 3;
    public int count;
    String local;
    protected String inherited;

    public Service() {
    }

    public Service(String name, int size) {
    }

    public static Service of(String name) {
        return new Service(name, 0);
    }

    public void accept(String text, int number, Integer boxed, Object any) {
    }

    public List<String> names(int[] counts, String[] texts) {
        return null;
    }

    public String getName() {
        return null;
    }

    public boolean isReady() {
        return true;
    }

    public void setName(String name) {
    }

    public void each(Visitor visitor) {
    }

    public enum Mode {
        FAST, SLOW
    }

    public static class Nested {
    }

    public record Point(int x, int y) {
    }

    @FunctionalInterface
    public interface Visitor {
        void visit(String name);
    }
}

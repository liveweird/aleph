// What is imported as static: methods, fields and member types, some of them inherited.
package shop.fixed;

public class Constants extends Inherited {
    public static final int LIMIT = 10;
    public static String label = "fixed";

    public static int twice(int value) {
        return value * 2;
    }

    public static String twice(String value) {
        return value + value;
    }

    public static int shadowed() {
        return 1;
    }

    public static class Nested {
    }

    public enum Colour {
        RED, GREEN
    }
}

class Inherited {
    public static final int FROM_ABOVE = 2;

    public static void helper() {
    }
}

class Other {
    public static final int LIMIT = 20;

    public static void helper() {
    }
}

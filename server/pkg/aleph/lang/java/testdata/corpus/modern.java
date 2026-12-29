package shop;

sealed interface Shape permits Circle, Square, Freeform {
}

record Point(int x, int y) {
}

record Circle(Point center, int radius) implements Shape {
}

final class Square implements Shape {
}

non-sealed class Freeform implements Shape {
}

sealed class Base permits Base.Only {
    static final class Only extends Base {
    }
}

class Drawer {
    static final String FRAME = """
        +----+
        | %s |
        +----+
        """;

    int weigh(Shape shape) {
        return switch (shape) {
            case Circle(Point(var x, var y), int r) when r > 0 && x > y -> r;
            case Circle c -> 0;
            case Square s -> {
                yield 1;
            }
            default -> FRAME.formatted(shape).length();
        };
    }

    void say(Object thing) {
        if (thing instanceof Point(int x, int y) && x > y) {
            var name = "%d".formatted(x);
        }
    }
}

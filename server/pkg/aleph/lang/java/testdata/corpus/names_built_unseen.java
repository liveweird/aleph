// Builders of which little or nothing is told: what their classes are called is still known, so that
// no other type of the name is taken for one of them.
package corpus.unseen;

import lombok.AccessLevel;
import lombok.Builder;
import lombok.Data;
import lombok.Value;
import lombok.experimental.SuperBuilder;

interface Api {
    @Value
    @Builder
    class Req {
        String id;
    }

    @Builder
    static String label(String head) {
        return head;
    }

    static void use() {
        Api.Req.builder().id("1").build().getId();
        StringBuilder b = Api.builder();
        b.head("x");
    }
}

@interface Tagged {
    @Data
    @Builder
    class Note {
        String text;
    }
}

class PageBuilder {
    void size(int size) {}
}

@Builder
class Page<T> {
    T item;
    int size;

    static void fill() {
        PageBuilder b = Page.builder();
        b.size(1);
    }
}

class SlipBuilder {
    void text(String text) {}
}

class Slip {
    private String text;

    @Builder
    Slip(String text) {
        this.text = text;
    }

    static void fill() {
        SlipBuilder b = Slip.builder();
        b.text("x");
    }
}

class Words {
    @Builder
    static String join(String head) {
        return head;
    }

    static void fill() {
        StringBuilder b = Words.builder();
        b.head("x");
    }
}

class Kinds {
    @Builder
    static void run(String a) {}
}

class Sizes {
    @Builder
    static int size(String a) {
        return 1;
    }
}

class Parts {
    @Builder
    static String[] split(String a) {
        return null;
    }
}

class Listing {
    @Builder
    static java.util.List<String> all(String a) {
        return null;
    }
}

class Named {
    @Builder(builderClassName = "Maker")
    static String of(String a) {
        return a;
    }
}

class Other {
    void a(String a) {}
}

@Builder(builderClassName = "Other")
class Renamed {
    String a;

    static void fill() {
        Other b = Renamed.builder();
        b.a("x");
    }
}

class PrefixedBuilder {
    void withA(String a) {}
}

@Builder(setterPrefix = "with")
class Prefixed {
    String a;

    static void fill() {
        PrefixedBuilder b = Prefixed.builder();
        b.withA("x");
    }
}

class HiddenBuilder {
    void a(String a) {}
}

@Builder(access = AccessLevel.PRIVATE)
class Hidden {
    String a;

    static void fill() {
        HiddenBuilder b = Hidden.builder();
        b.a("x");
    }
}

class TreeBuilder {
    void a(String a) {}
}

@SuperBuilder
class Tree {
    String a;

    static void fill() {
        TreeBuilder<?, ?> b = Tree.builder();
        b.a("x");
    }
}

@Builder
class Letter {
    String to;
    static String from;

    static String to(String s) {
        return s;
    }

    static class LetterBuilder {
        LetterBuilder self(String a) {
            to(a);
            String held = to;
            return this;
        }
    }
}

@Builder
record Open(String head, int... rest) {
    static void fill() {
        OpenBuilder b = Open.builder();
        b.head("x");
    }
}

// javac refuses a builder of a class that takes the one around it, so what follows is read only.
class Yard {
    @Builder
    class Gate {
        String at;
    }
}

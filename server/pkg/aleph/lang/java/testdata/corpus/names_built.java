package corpus.built;

import java.util.List;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import lombok.Singular;
import lombok.Value;
import lombok.With;

@Data
@Builder
class Invoice {
    private String number;
    private static String last;
    private final String kind = "sale";
    private int $spare;

    @Builder.Default
    private final String currency = "EUR";
}

@Builder(toBuilder = true)
class Parcel {
    private String build;
    private boolean isHeld;
    private String builder;

    static int builder(int size) {
        return size;
    }

    Parcel toBuilder(int copies) {
        return this;
    }
}

@Value
@Builder
class Amount {
    String currency;
    long cents = 0;
    String unit;
}

@Builder
class Entry {
    private String key;

    Entry(String key) {
        this.key = key;
    }
}

@Builder(toBuilder = true)
record Range(int from, int to) {
    Range {
        if (from > to) {
            throw new IllegalArgumentException();
        }
    }
}

@Builder
class Boxed<T> {
    private T item;
}

@Builder
class Listed {
    private String title;

    @Singular
    private List<String> lines;
}

@Builder
class Kept {
    private String name;

    public static class KeptBuilder {
    }
}

class Shelf {
    @Builder
    static class Fixed {
        private String at;
    }
}

class Made {
    private final String name;

    @Builder
    Made(String name) {
        this.name = name;
    }
}

@interface NotNull {
}

@Data
class Required {
    private final String id;

    @lombok.NonNull
    private String owner;

    @lombok.NonNull
    private String preset = "";

    private String note;
}

@Data
class Unsure {
    private final String id;

    @NotNull
    private String owner;
}

@Data
class Given {
    private String id;

    Given(String id) {
        this.id = id;
    }
}

@NoArgsConstructor(access = AccessLevel.PRIVATE, force = true)
@AllArgsConstructor(access = AccessLevel.PACKAGE)
@RequiredArgsConstructor
class Three {
    private final String a;
    private final String b;
    private String c;
}

class Later {
    @With
    @Getter
    @Builder.Default
    private final String stamp = "";
}

@Builder
class Stamped {
    @With
    @Builder.Default
    private final String stamp = "";

    Stamped(String stamp) {
        this.stamp = stamp;
    }
}

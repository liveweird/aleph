// The members that Lombok writes, as far as the text of a type shows them.
package shop.made;

import java.util.List;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.Value;
import lombok.With;
import lombok.experimental.Accessors;
import lombok.experimental.Tolerate;
import lombok.extern.java.Log;

@Data
@NoArgsConstructor(force = true)
@AllArgsConstructor
class Parcel {
    private final String id;
    private String label, note;
    private boolean sealed;
    private boolean isHeld;
    private Boolean checked;
    private int[] sizes[];
    private static int count;
    private String $spare;
    private int weight;
    @Setter(AccessLevel.NONE)
    private int height;
    @Getter(AccessLevel.PROTECTED)
    private String depot;
    @With
    private String owner;
    @Getter(lazy = true)
    private final List<String> history = List.of();

    public String getNote(int line) {
        return note.substring(line);
    }

    public void SETWEIGHT(int grams) {
        weight = grams;
    }

    public String getLabel() {
        return label.trim();
    }

    public void setChecked(Boolean... given) {
        checked = given[0];
    }
}

class Slot {
    @Getter
    @Setter(AccessLevel.PRIVATE)
    private String row;

    @Getter(AccessLevel.MODULE)
    private static int taken;

    private int free;
}

@Getter
class Twins {
    @Getter
    private String url;
    private String URL;
    private boolean done;
    private boolean isDone;
}

@Value
class Price {
    long amount;
    String currency = "EUR";

    @With
    boolean isNet;
}

@Log
class Courier {
    void run() {
        log.info("run");
    }
}

@Log
class Diary {
    private String log;
}

@Getter
enum Speed {
    SLOW(1), FAST(2);

    private final int level;

    Speed(int level) {
        this.level = level;
    }
}

@Log
record Note(String text) {
}

@With
record Stamp(String text) {
}

@ToString
@Builder(toBuilder = true)
class Order {
    @Getter
    private String code;
}

@Builder(builderMethodName = "start")
class Route {
    @Getter
    private String code;
}

@RequiredArgsConstructor(staticName = "of")
class Pair {
    @Getter
    private final String left;
}

@Data
@Accessors(fluent = true)
class Fluent {
    private String name;
}

@Data
class Tolerant {
    private String name;

    @Tolerate
    public void setName(int code) {
        name = String.valueOf(code);
    }
}

class Around {
    void run() {
        class Within {
            @Getter
            private String name;
        }
        new Within().getName();
    }

    @Getter
    static class Nested {
        private String name;
    }
}

class Stored {
    public void setId(String id) {}

    public String getName() {
        return "stored";
    }

    public void setLabel(Object any) {}
}

@Data
class Kept extends Stored {
    private final String id = "";

    @Getter(AccessLevel.NONE)
    private String name;

    private String label;
}

interface Titled {
    String getTitle();
}

@Getter
class Book implements Titled {
    private String title;
}

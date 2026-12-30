// What stands around a type, or elsewhere in its file, and decides what is made for it.
package shop.made.around;

import lombok.*;
import lombok.experimental.Accessors;

class Named {
    public String getName() { return ""; }
}

@Accessors(fluent = true)
class Shelf {
    @Data
    static class Box extends Named {
        private String name;

        static class Lid {
            @Getter
            private String colour;
        }
    }
}

// Its name is one of Lombok's, but only what is inside Codec means it.
class Codec {
    static class Data {}
}

@Data
class User extends Named {
    @NonNull
    private String name;
}

// At the top of the file it is nearer than what the whole package brings.
@interface Setter {}

class Card {
    @Setter
    @Getter
    private String number;
}

@Getter
class Crate {
    private String label;

    static class Slat {
        private String wood;
    }
}

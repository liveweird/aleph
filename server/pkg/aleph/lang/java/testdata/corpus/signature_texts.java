package texts;

import java.util.List;
import java.util.Map;

class Whole {
    List<@Size(message = "CANARY-type") String> names(Map<String, @Size(message = "CANARY-value") Integer> counts) {
        return null;
    }
}

class Broken {
    List<@Size(message = "CANARY-comma" max = 1) String> comma() {
        return null;
    }

    List<@Size("CANARY-plus" +) String> plus() {
        return null;
    }

    List<@Size(message = "CANARY-trailing",) String> trailing() {
        return null;
    }

    Map<String "CANARY-loose", Integer> loose() {
        return null;
    }

    void taken(List<@Size(message = "CANARY-parameter" min) String> names, Map<"CANARY-bare", Integer> counts) {
    }

    List<@Size(message = "CANARY-unclosed" String> cut() {
        return null;
    }
}

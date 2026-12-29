// Members that Lombok writes: only its annotations say that a type has more than it shows.
package shop.names;

import lombok.Builder;
import lombok.Data;
import lombok.NonNull;
import lombok.extern.slf4j.Slf4j;
import shop.other.Getter;

@Data
@Builder
class Order {
    private String id;

    String describe() {
        return getId();
    }
}

@Slf4j
class Logged {
    void run() {
        log.info("run");
        Order.builder().id("1").build().getId();
    }
}

@lombok.RequiredArgsConstructor
class Built {
    private final Order order;
}

class Accessed {
    @lombok.Getter
    private int count;
}

@Getter
class NotLombok {
    @NonNull
    private String kept;
}

class Below extends Order {
    void use() {
        getId();
        describe();
    }
}

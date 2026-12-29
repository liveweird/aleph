// Every element kind once, and every way a file names what it takes from elsewhere.
package shop.orders;

import java.util.List;
import java.util.*;
import static java.util.Objects.requireNonNull;
import static shop.money.Money.*;

public class Order {
    static {
        System.out.println("loaded");
    }

    private final List<String> lines;

    public Order(List<String> lines) {
        this.lines = requireNonNull(lines);
    }

    String total() {
        Runnable task = new Runnable() {
            @Override
            public void run() {
            }
        };
        return lines.toString() + task;
    }
}

interface Port {
    void send(Order order);
}

enum Status {
    OPEN
}

record Line(String item) {
}

@interface Audited {
}

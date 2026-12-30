package depot.core;

import java.util.ArrayList;
import java.util.List;

public class Stock {
    private final List<Item> items = new ArrayList<>();

    public static Stock empty() {
        return new Stock();
    }

    public void add(Item item) {
        items.add(item);
    }

    /** One of a name. */
    public void add(String name) {
        add(new Item(name, 1));
    }

    /** How many there are of a name; every name when none is given. */
    public int count(String name) {
        int sum = 0;
        for (Item item : items) {
            if (name == null || item.name().equals(name)) {
                sum += item.count();
            }
        }
        return sum;
    }
}

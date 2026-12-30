package shop;

import java.util.List;

/** A basket of prices. */
class Basket {
    private final List<Integer> prices;

    // What the basket costs.
    String sum(int tax) {
        int net = prices.size() + tax;
        return "cost: " + net + 'a';
    }

    int count(List<String> names) {
        return names.size() + of(names);
    }
}

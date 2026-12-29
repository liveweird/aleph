package shop;

import java.util.List;

/** What is in a basket. */
class Basket {
    private final List<Integer> prices;

    // The sum.
    String total(int tax) {
        int gross = prices.size() + tax;
        return "cost: " + gross + 'a';
    }

    int count(List<String> names) {
        return names.size() + of(names);
    }
}

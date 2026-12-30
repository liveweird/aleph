package shop;

import java.util.List;

/** A basket of prices. */
class Basket {
    private final List<Integer> prices;

    // What the basket costs.
    CharSequence total(int tax) {
        int gross = prices.size() + tax;
        return "cost: " + gross + 'a';
    }

    int count(List<CharSequence> names) {
        return names.size() + of(names);
    }
}

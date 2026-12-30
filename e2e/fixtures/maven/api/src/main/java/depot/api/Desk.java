package depot.api;

import static depot.core.Stock.empty;

import depot.core.Item;
import depot.core.Stock;

public class Desk {
    public Stock open(Item first) {
        Stock stock = empty();
        stock.add(first);
        return stock;
    }
}

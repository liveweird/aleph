package depot.api;

import depot.core.Item;

public interface StockApi {
    Item find(String name);
}

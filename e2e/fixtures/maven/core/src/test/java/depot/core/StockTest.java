package depot.core;

class StockTest {
    void countsAName() {
        Stock stock = new Stock();
        stock.add(new Item("bolt", 2));
        if (stock.count("bolt") != 2) throw new AssertionError();
    }
}

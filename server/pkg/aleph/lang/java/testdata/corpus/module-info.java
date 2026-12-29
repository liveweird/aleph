/** The module of the shop. */
open module shop.app {
    requires transitive java.logging;
    requires static lombok;
    exports shop.goods to shop.web;
    provides shop.goods.Seller with shop.goods.Stall;
    uses shop.goods.Buyer;
}

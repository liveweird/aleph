package shop.seen

fun Store.put(vararg rows: String) {}

fun check() {
    Store().put("a", "b")
}

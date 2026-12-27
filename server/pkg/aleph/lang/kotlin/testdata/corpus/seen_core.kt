package shop.seen

fun publish(name: String) {
    builder().put("service", name)
    deliver(name)
}

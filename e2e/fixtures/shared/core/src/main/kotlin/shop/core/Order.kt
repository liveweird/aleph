package shop.core

class Order(val customer: Customer, val item: Item) {
    fun total(): Int = item.price()
}

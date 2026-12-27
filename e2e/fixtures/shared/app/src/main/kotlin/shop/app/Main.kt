package shop.app

import shop.core.Book
import shop.core.Customer
import shop.core.Order
import shop.core.util.label

fun main() {
    val customer = Customer("Ann")
    val order = Order(customer, Book("Dune"))
    println(customer.label())
    println(order.total())
}

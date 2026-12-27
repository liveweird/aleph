package shop.app

import shop.core.Customer
import shop.core.Order

fun describe(order: Order): String = "an order"

// Kotlin takes the `describe` of CustomerText.kt, by the type of the argument.
fun summary(customer: Customer): String = describe(customer)

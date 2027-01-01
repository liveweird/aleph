package shop.report

import org.jetbrains.exposed.v1.jdbc.selectAll
import shop.data.Orders

// Nothing is seen to run this text, so that it reads `users` is only possible.
const val COUNTED = "SELECT count(*) FROM users"

fun orderCount(): Long = Orders.selectAll().count()

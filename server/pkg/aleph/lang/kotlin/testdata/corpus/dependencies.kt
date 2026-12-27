package shop.billing

import shop.orders.Order
import shop.orders.Order as Sale
import shop.util.*
import kotlin.math.max

annotation class Audited

interface Payable {
    fun pay(amount: Long): Boolean
}

interface Refundable : Payable

fun interface Rounding {
    fun round(value: Long): Long
}

open class Account(open val owner: String) {
    open fun describe(): String = owner
}

typealias Ledger = Map<String, List<Account>>

@Audited
class Invoice(
    val order: Order,
    private val rounding: Rounding,
    total: Long = 0,
) : Account(order.owner), Refundable {
    private var paid: Long = 0
    var history: MutableList<Entry> = mutableListOf()
    val lazyTotal by lazy { rounding.round(paid) }

    init {
        paid = total
    }

    override fun pay(amount: Long): Boolean {
        val entry = Entry(amount)
        history.add(entry)
        paid += amount
        paid++
        history[0] = entry
        Journal.lines = Journal.lines + 1
        return max(amount, 0L) > 0
    }

    fun summary(): String = history.joinToString { it.text() }

    fun texts(): List<String> = history.map(Entry::text)

    fun printer(): () -> String = ::summary

    fun maker(): (Long) -> Entry = ::Entry
}

class Entry(val amount: Long) {
    fun text(): String = "amount $amount"
}

object Journal {
    var lines: Int = 0
    val name = "journal"
}

class Forwarding(private val target: Payable) : Payable by target

fun Order.invoice(): Invoice = Invoice(this, { it }, 1L)

fun label(value: Any): String {
    if (value is Invoice) return value.summary()
    val account = value as Account
    return when (value) {
        is Entry -> value.text()
        else -> account.describe()
    }
}

fun attempt(orders: List<Order>) {
    try {
        for (order in orders) order.invoice().pay(1)
        orders.forEach { (id, owner) -> println("$id $owner") }
    } catch (e: IllegalStateException) {
        println(e.message ?: Journal.name)
    }
    val types = listOf(Invoice::class, Sale::class)
    with(Journal) { println(name) }
    fun local(times: Int): Int = times + Journal.lines
    local(2)
}

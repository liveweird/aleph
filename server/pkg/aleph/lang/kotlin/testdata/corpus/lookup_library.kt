package lib.things

open class Base {
    val common = 1
    fun inherited(): String = "x"
}

class Box<T>(val item: T) {
    fun held(): T = item
}

object Registry {
    val size = 0
    fun register(name: String) {}
}

class Factory {
    companion object {
        fun make(): Factory = Factory()
    }

    fun build() = Product("p")
}

class Product(val title: String) {
    fun ship(): Receipt = Receipt()
}

class Receipt {
    fun print() {}
}

fun topLevel(): Product = Product("t")

fun overloaded(x: Int) {}

fun overloaded(x: String) {}

fun shared() {}

private fun hidden() {}

fun Product.describe(): String = title

fun Receipt.describe(): String = "r"

val Receipt.size: Int get() = 0

fun Receipt.stamp(): Int = 0

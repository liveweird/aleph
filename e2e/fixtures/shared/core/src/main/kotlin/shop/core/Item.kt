package shop.core

open class Item(val title: String) : Priced {
    override fun price(): Int = 1
}

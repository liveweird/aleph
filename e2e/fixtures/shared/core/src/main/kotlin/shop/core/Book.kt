package shop.core

class Book(title: String) : Item(title) {
    override fun price(): Int = 12
}

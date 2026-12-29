package depot.core

class Label(val text: String) {
    fun width(): Int = text.length
}

fun label(item: Item): Label = Label(item.name)

fun held(stock: Stock): Int = stock.count("bolt")

fun marked(crate: Crate): String = crate.mark

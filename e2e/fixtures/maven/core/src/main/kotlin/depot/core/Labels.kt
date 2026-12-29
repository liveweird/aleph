package depot.core

class Label(val text: String)

fun label(item: Item): Label = Label(item.name)

package shop.branches

interface Handler {
    fun handle()
}

class Slow : Handler {
    override fun handle() {}
}

class Fast : Handler {
    override fun handle() {}
}

class Lazybones : Handler {
    override fun handle() {}
}

class Alone {
    fun handle() {}
}

fun pick(k: Int) = when (k) {
    1 -> Slow()
    2 -> Fast()
    else -> Lazybones()
}

fun branches(c: Boolean, k: Int, spare: Alone?) {
    val either = if (c) Slow() else Fast()
    either.handle()
    pick(k).handle()
    val other = outside(k) ?: Fast()
    other.handle()
    val rules = listOf(Slow(), Fast())
    rules.forEach { it.handle() }
    val sure = if (c) Alone() else Alone()
    sure.handle()
    val checked = spare ?: error("none")
    checked.handle()
    val kept = if (c) Alone() else null
    kept?.handle()
}

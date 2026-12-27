package shop

class Rates(val base: Int) {
    fun gross(net: Int): Int = scaled(net) + base

    private fun scaled(net: Int): Int {
        val factor = 3
        return net * factor
    }

    fun rounded(net: Int): Int {
        val step = 6
        return net / step * step
    }

    fun none(): Int = 0
}

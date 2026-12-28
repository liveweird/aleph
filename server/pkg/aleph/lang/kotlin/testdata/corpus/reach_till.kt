package shop

class Rates(val base: Int) : AutoCloseable {
    override fun close() = Unit
}

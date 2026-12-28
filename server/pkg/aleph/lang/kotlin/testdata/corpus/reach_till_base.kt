package shop

class Rates(val base: Int = 0) : AutoCloseable {
    override fun close() = Unit
}

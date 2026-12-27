package sample

object Registry : Closeable by NoopCloseable {
    const val LIMIT = 16
    private var count = 0
        private set

    override fun close() = Unit
}

class Outer private constructor(private val name: String) {
    companion object Factory {
        @JvmStatic
        fun create(name: String = "outer"): Outer = Outer(name)
    }

    inner class Inner {
        fun owner(): String = this@Outer.name
    }

    class Nested

    val listener = object : Runnable {
        override fun run() {}
    }
}

fun interface Check {
    fun passes(value: Int): Boolean
}

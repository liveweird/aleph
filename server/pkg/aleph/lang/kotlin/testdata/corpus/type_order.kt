package shop.order

fun log(x: String) {}

fun create() {}

fun helper() {}

open class Parent {
    fun create() {}
}

class Outer {
    fun log(x: String) {}

    companion object {
        fun make() {
            log("a")
        }
    }

    class Nested {
        fun run() {
            log("b")
        }
    }

    inner class Inner {
        fun run() {
            log("c")
        }
    }
}

class Kid : Parent() {
    companion object {
        fun create() {}
    }

    fun run() {
        create()
    }
}

class Config {
    fun load() {}

    companion object {
        fun load() {}
    }
}

open class Base {
    private fun helper() {}
}

class Child : Base() {
    fun run() {
        helper()
    }
}

fun read() {
    Config.load()
    Config::load
}

interface Named {
    val shown: String
}

class Card(override val shown: String) : Named {
    val width = shown.length
}

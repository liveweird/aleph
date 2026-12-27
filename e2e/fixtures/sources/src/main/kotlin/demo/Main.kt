package demo

class PoliteGreeter : Greeter {
    override fun greet(name: String): String = "Good day, $name"
}

fun main() {
    println(PoliteGreeter().greet("Aleph"))
}

// Forms that are easy to read wrongly, counted by hand as in `flow.kt`, before any of them was scored.
package shop.flow

open class Base(val n: Int)

// 3, 3, 1: a comment between the two words changes nothing
fun commented(a: Boolean, b: Boolean) {
    if (a) return                           // 1; +1
    else /* or */ if (b) return             // alternative: 1; +1
    else println()                          // 1
}

// 3, 3, 1: a label before the second `if` leaves it an else-if
fun labelled(a: Boolean, b: Boolean) {
    if (a) return                           // 1; +1
    else other@ if (b) return               // alternative: 1; +1
    else println()                          // 1
}

// 3, 3, 1: and so does an annotation
fun annotated(a: Boolean, b: Boolean) {
    if (a) return                           // 1; +1
    else @Suppress("x") if (b) return       // alternative: 1; +1
    else println()                          // 1
}

// 0, 1, 0: what an annotation is given is a constant
@Suppress("x" + (true && false))
fun constant() = Unit

// 2, 2, 1: a template runs what it holds
fun template(a: Boolean): String = "${if (a) 1 else 2}" // 1; +1. Otherwise: 1

// 4, 3, 2: the function evaluates what it passes to the object it makes, where it makes it
fun built(on: Boolean, x: Int): Any {
    if (on) {                               // 1; +1
        return object : Base(if (x > 0) 1 else 2) {} // branch at level 1: 2; +1. Otherwise: 1
    }
    return x
}

// 2, 2, 1: and what it delegates to
fun delegated(a: Boolean, r: Runnable, q: Runnable): Runnable =
    object : Runnable by (if (a) r else q) {} // 1; +1. Otherwise: 1

// 2, 2, 2, all in passed functions. What is declared inside a passed function stands in it, however
// deep inside; what is declared inside that declaration is inside it, and is not marked again.
fun kept(items: List<Int>, on: Boolean) {
    items.forEach {                         // passed function at level 0
        fun inner(x: Int) = if (x > 0) x else 0 // 1; +1. Otherwise: 1
        if (on) {                           // branch at level 1: 2; +1
            fun deeper() = Unit             // 0
        }
        val task = object : Runnable {
            // 1, 2, 1
            override fun run() {
                if (on) inner(it)           // 1; +1
            }
        }
    }
    // 1, 2, 1
    fun outside() {
        if (on) return                      // 1; +1
    }
}

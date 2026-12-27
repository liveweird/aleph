// Constructs of a flow, counted by hand. Above each declaration: its cognitive complexity, its cyclomatic
// complexity and its depth, and where a passed function has a part, the points inside one. Beside a line:
// what it adds, as `cognitive; +cyclomatic`. The numbers come from the rules, never from what Aleph says.
package shop.flow

// 7, 6, 2
fun discount(items: IntArray, member: Boolean): Int {
    var total = 0
    for (price in items) {                  // loop at level 0: 1; +1
        if (price > 100 && member) {        // branch at level 1: 2; +1. A run of &&: 1; +1
            total += 10
        } else if (price > 50) {            // alternative: 1; +1
            total += 5
        } else {                            // otherwise: 1
            total += 1
        }
    }
    return when {                           // switch at level 0: 1
        total > 20 -> 20                    // case: +1
        else -> total
    }
}

// 4, 4, 1: a chain of else-if stays flat
fun grade(score: Int): Int {
    if (score > 90) return 1                // 1; +1
    else if (score > 70) return 2           // 1; +1
    else if (score > 50) return 3           // 1; +1
    else return 4                           // 1
}

// 4, 3, 2: braces make it an else with an if inside, not an else-if
fun braced(a: Boolean, b: Boolean): Int {
    if (a) {                                // 1; +1
        return 1
    } else {                                // 1
        if (b) return 2                     // branch at level 1: 2; +1
    }
    return 3
}

// 11, 17, 0
fun mixed(a: Boolean, b: Boolean, c: Boolean, d: Boolean): Boolean {
    val plain = a && b && c                 // one run: 1; +2
    val same = a && (b && c)                // parentheses around the same operator end no run: 1; +2
    val turns = a && (b || c) && d          // read from left to right &&, ||, &&: 3; +3
    val pairs = a && b || c && d            // &&, ||, &&: 3; +3
    val apart = a || !(b || c)              // a negation has runs of its own: 2; +2
    return plain || same || turns || pairs || apart // 1; +4
}

// 6, 5, 2
fun route(kind: Int, size: Int, on: Boolean): Int {
    return when (kind) {                    // switch at level 0: 1
        1, 2 -> when (size) {               // one case for the entry: +1. Switch at level 1: 2
            0 -> 1                          // +1
            else -> 2
        }
        3 -> if (on) 3 else 4               // +1. Branch at level 1: 2; +1. Otherwise: 1
        else -> 0
    }
}

// 2, 4, 1: a `when` without a subject
fun sign(x: Int, y: Int): Int = when {      // switch: 1
    x > 0 && y > 0 -> 1                     // case: +1. A run: 1; +1
    x < 0, y < 0 -> -1                      // case: +1
    else -> 0
}

// 0, 1, 0: elvis and safe calls say what happens for a missing value without breaking the flow
fun length(name: String?, other: String?): Int {
    val first = name ?: return 0
    return first.trim()?.length ?: other?.length ?: 0
}

// 6, 6, 2: `try` and `finally` add nothing and nest nothing, each handler counts
fun load(path: String, retry: Boolean) {
    try {
        if (retry) println(path)            // 1; +1
    } catch (e: IllegalStateException) {    // 1; +1
        if (retry) println(e)               // branch at level 1: 2; +1
    } catch (e: Exception) {                // 1; +1
        println(e)
    } finally {
        if (retry) println()                // 1; +1
    }
}

// 17, 7, 3: only a `break` or `continue` with a label counts as a jump
fun seek(rows: List<List<Int>>): Int {
    outer@ for (row in rows) {              // loop: 1; +1
        for (cell in row) {                 // loop at level 1: 2; +1
            if (cell == 0) continue@outer   // branch at level 2: 3; +1. Jump: 1
            if (cell < 0) break@outer       // 3; +1. Jump: 1
            if (cell == 1) continue         // 3; +1
            if (cell == 2) return cell      // 3; +1
        }
    }
    return 0
}

// 3, 4, 1
fun spin(n: Int) {
    var i = 0
    while (i < n && n > 0) i++              // loop: 1; +1. A run: 1; +1
    do { i-- } while (i > 0)                // loop: 1; +1
}

// 9, 5, 3, of which 8 in passed functions
fun lambdas(items: List<Int>, on: Boolean) {
    if (on) {                               // 1; +1
        items.forEach {                     // passed function at level 1
            if (it > 0) return@forEach      // branch at level 2: 3; +1. A `return@` is no jump
        }
    }
    items.filter(fun(x: Int): Boolean {     // passed function at level 0
        return if (x > 1) true else false   // branch at level 1: 2; +1. Otherwise: 1
    })
    val later = { if (on) println() }       // passed function. Branch at level 1: 2; +1
}

// 1, 2, 1, and 4 with what is inside it
fun outer(n: Int) {
    if (n > 0) {                            // 1; +1
        // 3, 3, 2: an element of its own, so its levels start again
        fun inner(m: Int) {
            for (i in 0..m) {               // loop: 1; +1
                if (i > 1) println()        // branch at level 1: 2; +1
            }
        }
        inner(n)
    }
}

// 1, 2, 1, and 2 with what is inside it: the object's members count for themselves
fun handler(on: Boolean): Runnable {
    if (on) println()                       // 1; +1
    return object : Runnable {
        // 1, 2, 1
        override fun run() {
            if (on) println()               // 1; +1
        }
    }
}

// The class itself 0; 13 with what is inside it
open class Account(
    // of the constructor, 2, 2, 1
    private val limit: Int = if (DEBUG) 1 else 2, // 1; +1. Otherwise: 1
) {
    // 1, 2, 1
    var used: Int = 0
        set(value) { if (value > 0) field = value } // 1; +1

    // 2, 2, 1
    val left: Int
        get() = if (used < limit) limit - used else 0 // 1; +1. Otherwise: 1

    // 3, 2, 2, all of it in a passed function
    val label: String by lazy { if (limit > 9) "big" else "small" } // branch at level 1: 2; +1. Otherwise: 1

    // 1, 2, 0
    val flags = used > 0 || limit > 0       // a run: 1; +1

    // 1, 2, 1
    init { if (limit < 0) error("no") }     // 1; +1

    // 2, 2, 1
    constructor(a: Int, b: Int) : this(if (a > b) a else b) // 1; +1. Otherwise: 1

    // 1, 2, 0: a default value is code of the function
    fun draw(amount: Int = limit, hard: Boolean = amount > 0 && used > 0): Int = amount // a run: 1; +1
}

// 2, 2, 1: what is passed to a supertype, where no constructor is written, is code of the class
class Child : Account(if (DEBUG) 1 else 2)  // 1; +1. Otherwise: 1

enum class Size(val n: Int) {
    // 2, 2, 1
    SMALL(if (DEBUG) 1 else 2),             // 1; +1. Otherwise: 1
}

// 2, 2, 1
val TOP = if (DEBUG) 1 else 2               // 1; +1. Otherwise: 1

const val DEBUG = false

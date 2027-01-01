package shop.routes

import shop.paths.Paths

// What the paths of other files are named by, in Kotlin.
const val BASE = "/base"
const val PUT = BASE + "/put"
const val MIXED = Paths.API + "/mixed"
val PLAIN = "/plain-val"
val LOWER = BASE + "/lower"
const val TEMPLATE = "$BASE/template"

object Routes {
    const val ORDERS = "/orders"
    val LOOSE = "/loose"
}

class Links {
    companion object {
        const val SELF = "/self"
    }
}

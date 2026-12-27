package shop

import other.Thing

fun Rates.might(thing: Thing): Int = with(thing) { gross(1) }

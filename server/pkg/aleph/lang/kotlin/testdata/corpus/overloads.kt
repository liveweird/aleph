@file:JvmName("GeneratedReportKt")

package shop.hard

fun <T : Number> same(value: T) = value

fun <T : CharSequence> same(value: T) = value

fun <T> alone(value: T) where T : Number, T : Comparable<T> = value

context(Logger)
fun note(text: String) = text

context(Metrics)
fun note(text: String) = text

context(log: Logger)
fun named() = 1

fun any(value: dynamic) = value

fun documented(@Doc("vararg") value: String) = value

fun spread(vararg values: String) = values

fun init() = 1

class Holder {
    init { }

    constructor() { }

    fun constructor() = 1

    override fun toString() = "h"

    public override fun hashCode() = 1
}

fun first(rows: Triple<Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Int, Int>) = 1

fun first(rows: Triple<Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Map<String, List<Pair<Int, String>>>, Int, Long>) = 1

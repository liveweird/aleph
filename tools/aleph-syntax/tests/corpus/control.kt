package sample

fun classify(value: Any?, limit: Int): String {
    var seen = 0
    loop@ while (seen < limit) {
        seen++
        if (seen == 2) continue@loop else if (seen > 5) break
    }
    do {
        seen -= 1
    } while (seen > 0)
    for ((key, entry) in mapOf(1 to "a").entries.withIndex()) seen += key

    val kind = when (val v = value) {
        null -> "none"
        0, 1 -> "bit"
        in 2..<limit -> "small"
        !in limit until 100 -> "outside"
        is String if v.isEmpty() -> "blank"
        is String -> "text"
        else -> "other"
    }
    val label = when {
        limit < 0 -> throw IllegalArgumentException("negative: $limit")
        else -> kind
    }
    return try {
        label.uppercase()
    } catch (e: RuntimeException) {
        e.message ?: ""
    } finally {
        seen = 0
    }
}

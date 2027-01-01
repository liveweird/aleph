package shop.marked.kt.held

object Held {
    const val HOOK = "/hook?token=CANARY-query"
    const val PATTERNED = "/p/{id:CANARY-pattern}"
    const val PLACED = "\${api.base:CANARY-default}/x"
    const val SHOWN = "/shown"
    const val UNNAMED = "/CANARY-unnamed"
    val LATE = "/CANARY-late"
    const val RENAMED = "/CANARY-renamed"
    const val SECRET = "/secret?token=CANARY-secret"
    const val TEMPLATE = "$SECRET/t"
    const val LONG = "/CANARY-long/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
    const val MEDIA = "/CANARY-media"
    const val PARAM = "/CANARY-param"
    const val HEADER = "/CANARY-header"
}

object Other {
    const val SHOWN = "/CANARY-other"
    const val PATTERNED = "/CANARY-other-pattern"
}

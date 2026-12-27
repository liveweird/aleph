package sample

fun describe(user: User, price: Int): String {
    val simple = "name: $user, price: \$ $price"
    val nested = "items: ${user.items.joinToString { "[${it.id}]" }} end"
    val raw = """
        |{ "name": "${user.name}", "path": "C:\temp" }
        |$user costs ${'$'}$price
    """.trimMargin()
    val multi = $$"""schema: $id, value: $${price}"""
    val escapes = "tab\t quote\" unicode\u0041 ${'"'}"
    val chars = listOf('a', '\n', '\'', '\u0041')
    val numbers = listOf(1_000_000, 0xFF_EC, 0b1010, 2.5e-3, 10L, 3u, 1.5f)
    return simple + nested + raw + multi + escapes + chars + numbers
}

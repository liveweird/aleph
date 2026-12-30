package texts

class Whole {
    fun names(counts: Map<String, @Size(message = "CANARY-value") Int>): List<@Size(message = "CANARY-type") String> = listOf()
}

class Broken {
    fun comma(): List<@Size(message = "CANARY-comma" max = 1) String> = listOf()

    fun plus(): List<@Size("CANARY-plus" +) String> = listOf()

    val loose: Map<String "CANARY-loose", Int> = mapOf()

    fun taken(names: List<@Size(message = "CANARY-parameter" min) String>, counts: Map<"CANARY-bare", Int>) {}

    fun cut(): List<@Size(message = "CANARY-unclosed" String> = listOf()
}

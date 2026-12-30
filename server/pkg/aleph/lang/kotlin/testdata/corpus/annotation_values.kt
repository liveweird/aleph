package demo

import demo.Constants
import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.eclipse.microprofile.config.inject.ConfigProperty

@ConditionalOnProperty(prefix = "app", name = ["one", "two"], havingValue = "CANARY")
class Reads(
    @Value("\${by.parameter}") plain: String,
    @param:Value("\${by.property:CANARY}") val property: String,
) {
    @Value("\${app.name}")
    lateinit var name: String

    @field:Value("a \${b.c:CANARY} \$x \t\u0041 \"q\" $ 5$")
    var escaped: String = ""

    @Value(Constants.NAME)
    var constant: String = ""

    @Value("${Constants.NAME}")
    var interpolated: String = ""

    @Value("$plain")
    var short: String = ""

    @Value("\${" + "joined}")
    var joined: String = ""

    @ConfigProperty(name = "greeting.message", defaultValue = "CANARY")
    var greeting: String = ""

    @Value("""${'$'}{in.raw}""")
    var raw: String = ""

    @Value("""plain.raw\n""")
    var rawPlain: String = ""

    @get:[Value("\${first.one}") Suppress("x")]
    var listed: String = ""

    @Suppress(names = arrayOf("a"), *arrayOf("b"), "c",)
    fun call(@Value(value = "\${by.method}") n: Int) {}
}

package bindk

import java.time.Clock
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.bind.Name
import org.springframework.stereotype.Component
import org.eclipse.microprofile.config.inject.ConfigProperty

@Component
@ConfigurationProperties("kscan")
class KScanned(private val clock: Clock) {
    var zone: String? = null
}

@ConfigurationProperties("kctor")
class KByConstructor(@Name("import") val imported: String, val other: String) {
    constructor(count: Int) : this("", "")
}

@ConfigurationProperties("kvar")
class KVars {
    var open: Int = 0
    private var hidden: Int = 0
    var guarded: Int = 0
        private set
    internal var inside: Int = 0
    var tags: Map<String, String> = mapOf()
    var items: MutableList<String> = mutableListOf()
        private set
    val fonts = Fonts()
    private val kept = Fonts()

    class Fonts {
        var directory: String = ""
    }
}

class KUnnamed(@ConfigProperty val head: String) {
    @ConfigProperty
    lateinit var body: String
}

@ConfigurationProperties("kplain")
class KPlain {
    var isActive: Boolean = false
    var url: String = ""
}

@ConfigurationProperties("khead")
class KHead(@Name("import") val imported: String, val other: String) {
    var late: String = ""
}

@ConfigurationProperties("kshadow")
class KShadow(url: String) {
    val url: String = url
}

@ConfigurationProperties("knest")
class KNest {
    var pool: Pool = Pool()

    class Pool(var size: Int = 1) {
        var name: String = ""
    }
}

class KHolder {
    @ConfigurationProperties("kprivate")
    private class Secret(val name: String)

    @ConfigurationProperties("kinner")
    inner class Inner(val name: String)
}

@ConfigurationProperties("kfield")
class KFields {
    @JvmField
    var flat: String = ""
    var wait: kotlin.time.Duration = kotlin.time.Duration.ZERO
}

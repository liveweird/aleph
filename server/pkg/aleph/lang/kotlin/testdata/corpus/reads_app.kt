package shop

import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.context.properties.ConfigurationProperties
import org.eclipse.microprofile.config.inject.ConfigProperty

class KotlinReads(
    @Value("\${app.url:CANARY-default}") val url: String,
    @ConfigProperty(name = "app.name") private val name: String,
) {
    @Value("\${app.feature.on}")
    lateinit var feature: String

    @field:Value("\${app.kept}")
    private var kept: String = "CANARY-initial"

    @Value("app.url")
    var plain: String? = null

    @Value("#{'CANARY-expression'}")
    var computed: String? = null

    @Scheduled(cron = """CANARY-cron""", zone = "CANARY-zone")
    fun tick() = Unit
}

@ConfigurationProperties("app.mail")
data class KotlinMail(val host: String, val maxSize: Int)

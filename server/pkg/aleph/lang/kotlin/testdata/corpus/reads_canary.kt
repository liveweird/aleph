package canary

import org.eclipse.microprofile.config.inject.ConfigProperty
import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty

class KotlinMarkers(
    @Value("\${app.url}") val url: String = "CANARY-parameter-default",
    @ConfigProperty(name = "app.name", defaultValue = "CANARY-kotlin-fallback") val name: String,
) {
    @Value($$"${app.feature.on:CANARY-dollars}")
    lateinit var feature: String

    @Value("\${app.kotlin.only}")
    lateinit var onlyHere: String

    @ConditionalOnProperty(name = ["app.feature.on"], havingValue = "CANARY-having")
    fun conditional() {
    }
}

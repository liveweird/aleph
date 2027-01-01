package shop.web

import io.ktor.server.routing.get
import io.ktor.server.routing.routing
import io.ktor.server.testing.testApplication

class ServedTest {
    fun probes() = testApplication {
        routing {
            get("/probe") { }
        }
    }
}

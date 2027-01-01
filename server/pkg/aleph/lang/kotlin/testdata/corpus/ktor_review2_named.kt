package shop.web

import io.ktor.server.application.Application
import io.ktor.server.engine.embeddedServer
import io.ktor.server.netty.Netty
import io.ktor.server.routing.get
import io.ktor.server.routing.routing
import io.ktor.server.testing.testApplication

fun start() {
    embeddedServer(Netty, port = 8082) {
        routing { get("/named") { } }
    }
}

fun triedByName() = testApplication {
    routing { get("/by-name") { } }
    application {
        routing { get("/inside") { } }
    }
}

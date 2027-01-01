package shop.web

import io.ktor.server.application.*
import io.ktor.server.engine.*
import io.ktor.server.netty.*
import io.ktor.server.response.*
import io.ktor.server.routing.*

fun main() {
    embeddedServer(Netty, port = 8080) {
        routing {
            get("/x") { call.respondText("x") }
            get("/later", elsewhere)
        }
    }.start(wait = true)
    embeddedServer(Netty, port = 8081, module = Application::module)
}

fun Application.module() {
    routing {
        get("/module") { }
    }
}

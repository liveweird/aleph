package shop.web

import a.`éééééx` as get
import b.`éééééx` as get
import io.ktor.server.application.Application
import io.ktor.server.routing.put
import io.ktor.server.routing.routing

fun Application.backticked() {
    routing {
        put("/before") { }
        get("/aliased") { }
    }
}

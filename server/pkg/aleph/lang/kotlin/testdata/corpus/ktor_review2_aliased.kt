package shop.web

import a.b as authenticate
import c.d as authenticate
import io.ktor.server.application.Application
import io.ktor.server.routing.get
import io.ktor.server.routing.routing

fun Application.aliased() {
    routing {
        get("/before") { }
        authenticate("one") { get("/inside") { } }
    }
}

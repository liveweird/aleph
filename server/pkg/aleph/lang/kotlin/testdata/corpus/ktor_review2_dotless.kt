package shop.web

import thing as authenticate
import other as authenticate
import io.ktor.server.application.Application
import io.ktor.server.routing.get
import io.ktor.server.routing.routing

fun Application.dotless() {
    routing {
        get("/before") { }
        authenticate("one") { get("/inside") { } }
    }
}

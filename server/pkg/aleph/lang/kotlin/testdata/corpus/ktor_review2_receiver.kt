package shop.web

import io.ktor.server.application.Application
import io.ktor.server.routing.*

fun Route.own() {
    this.get("/x") { }
}

fun other(route: Route) {
    route.get("/y") { }
}

fun Application.receivers() {
    routing {
        own()
        other(this)
        // A verb on `this` with a label is not told by the platform: it is counted.
        route("/a") {
            this@route.get("/own") { }
        }
    }
}

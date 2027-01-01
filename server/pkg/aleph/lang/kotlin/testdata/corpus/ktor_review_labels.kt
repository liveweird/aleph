package shop.web

import io.ktor.server.application.Application
import io.ktor.server.auth.authenticate
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

fun Application.labelled() {
    routing {
        api()
        route("/v1") {
            users(this@routing)
            this@routing.orders()
        }
        route("/v2") { users(this@route) }
    }
}

// `this` with a label stands for what is here only where it names the function that is nearest.
fun Route.api() {
    route("/internal") {
        this@api.get("/health") { }
        this@route.get("/own") { }
        authenticate { this@route.get("/closed") { } }
        names.forEach { this@route.get("/each") { } }
    }
    this@api.get("/direct") { }
}

fun users(route: Route) = with(route) {
    get("/users") { }
}

fun Route.orders() {
    get("/orders") { }
}

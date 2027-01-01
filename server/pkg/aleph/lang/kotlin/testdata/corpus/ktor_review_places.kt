package shop.web

import io.ktor.server.application.Application
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

fun Application.places(other: Route) {
    routing {
        route("/pub") { mount(this, other) }
        route("/named") { swapped(admin = this, open = other) }
    }
}

// Each parameter has the places that pass it.
fun Route.mount(open: Route, admin: Route) {
    with(open) { get("/open") { } }
    with(admin) { get("/admin") { } }
}

// By name an argument may be any of them.
fun Route.swapped(open: Route, admin: Route) {
    with(open) { get("/swapped-open") { } }
    with(admin) { get("/swapped-admin") { } }
}

package shop.web

import io.ktor.server.application.Application
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

// Of a function with two builders only what is proven of the last is known.
fun Route.twice(a: Route.() -> Unit, b: Route.() -> Unit = {}) {
    route("/1") { a() }
    route("/2") { b() }
}

fun Route.first(build: Route.() -> Unit) {
    twice(build)
}

fun Route.second(build: Route.() -> Unit) {
    twice({}, build)
}

fun Route.byName(build: Route.() -> Unit) {
    twice(b = {}, a = build)
}

fun Application.defaults() {
    routing {
        first { get("/x") { } }
        second { get("/y") { } }
        byName { get("/z") { } }
    }
}

package shop.web

import io.ktor.server.application.Application
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

fun Application.wrapping() {
    routing {
        elsewhere { get("/a") { } }
        invoked { get("/b") { } }
        same { get("/c") { } }
        one { get("/d") { } }
        last { get("/e") { } }
        // What is written for a call inside its parentheses is given something that is not told.
        both({ get("/f") { } }, { })
    }
}

// Called on another route, what it is given is put around that one.
fun Route.elsewhere(build: Route.() -> Unit) {
    val child = route("/v1") { }
    build(child)
}

fun Route.invoked(build: Route.() -> Unit) {
    val child = route("/v2") { }
    build.invoke(child)
}

fun Route.same(build: Route.() -> Unit) {
    route("/same") { build(this) }
}

// A function that takes two is described by the one that stands last.
fun Route.both(a: Route.() -> Unit, b: Route.() -> Unit) {
    route("/first") { a() }
    route("/second") { b() }
}

fun Route.one(build: Route.() -> Unit) {
    both(build, { })
}

fun Route.last(build: Route.() -> Unit) {
    both({ }, build)
}

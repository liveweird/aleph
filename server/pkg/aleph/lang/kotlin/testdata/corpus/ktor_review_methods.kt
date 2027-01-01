package shop.web

import io.ktor.http.HttpMethod
import io.ktor.server.application.Application
import io.ktor.server.routing.Route
import io.ktor.server.routing.method
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

fun Application.methods() {
    routing {
        method(HttpMethod.Post) { hooks() }
        route("/g", HttpMethod.Get) { hooks() }
        route("/n") { hooks() }
        method(HttpMethod.Put) { outer() }
        route("/w") { method(HttpMethod.Delete) { wrapped { deeper() } } }
        method(HttpMethod.Options) { patched() }
    }
}

// The method around a call goes with the path that the call hands on.
fun Route.hooks() {
    route("/h") { handle { } }
}

fun Route.outer() {
    route("/o") { inner() }
}

fun Route.inner() {
    route("/i") { handle { } }
}

fun Route.wrapped(build: Route.() -> Unit) {
    route("/wrapped") { build() }
}

fun Route.deeper() {
    route("/x") { handle { } }
}

// The nearest method holds.
fun Route.patched() {
    route("/p", HttpMethod.Patch) { handle { } }
}

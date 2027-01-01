package shop.web

import io.ktor.http.HttpMethod
import io.ktor.server.application.Application
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.handle
import io.ktor.server.routing.method
import io.ktor.server.routing.route
import io.ktor.server.routing.routing
import library.libraryBlock

fun Route.posts(build: Route.() -> Unit) {
    method(HttpMethod.Post) { build() }
}

fun Route.patched(build: Route.() -> Unit) {
    method(HttpMethod.Patch, build)
}

fun Route.unproven(build: Route.() -> Unit) {
    libraryBlock { build() }
}

// A `handle` serves the method that stands around it, and `…` where that is not known.
fun Application.methods() {
    routing {
        posts {
            route("/hook") { handle { } }
            route("/put", HttpMethod.Put) { handle { } }
            get("/verb") { }
        }
        unproven {
            route("/o") { handle { } }
        }
        route("/a", HttpMethod.Post) {
            libraryBlock {
                route("/b") { handle { } }
                route("/c", HttpMethod.Delete) { handle { } }
            }
        }
        route("/plain") { handle { } }
        patched {
            route("/passed") { handle { } }
        }
    }
}

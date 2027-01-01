package shop.web

import io.ktor.http.HttpMethod
import io.ktor.server.application.Application
import io.ktor.server.auth.authenticate
import io.ktor.server.plugins.ratelimit.RateLimitName
import io.ktor.server.plugins.ratelimit.rateLimit
import io.ktor.server.routing.Route
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.method
import io.ktor.server.routing.patch
import io.ktor.server.routing.post
import io.ktor.server.routing.put
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

const val ITEMS = "items"

fun Application.plain(names: List<String>) {
    routing {
        get("/health") {
            answer()
        }
        route("/api/v1") {
            authenticate("CANARY_realm") {
                rateLimit(RateLimitName("CANARY_limit")) {
                    get {
                        answer()
                    }
                    post(ITEMS) {
                        answer()
                    }
                    delete("items/{id?}") { }
                }
            }
            route("/hooks", HttpMethod.Post) {
                handle {
                    answer()
                }
            }
            method(HttpMethod.Put) {
                handle { }
            }
            route("/any/") {
                handle { }
            }
            names.forEach { name ->
                get("/each") { }
            }
            with(this) { get("/with") { } }
            patch<String> { }
            get("/twice") { }
            get("/twice") { }
            wrapped { get("/wrapped") { } }
        }
        put<String>("/body/{path...}") { }
    }
}

fun Route.outside() {
    get("/login") { }
    route("/users") {
        get("/{id}") { }
    }
}

fun wrapped(block: () -> Unit) = block()

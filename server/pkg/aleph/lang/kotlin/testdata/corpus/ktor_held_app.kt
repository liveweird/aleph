package shop.held

import io.ktor.server.application.Application
import io.ktor.server.plugins.ratelimit.RateLimitName
import io.ktor.server.plugins.ratelimit.rateLimit
import io.ktor.server.routing.get
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

fun Application.held(api: Api) {
    routing {
        route("/api") { users() }
        route("/admin") { users() }
        rateLimit(RateLimitName("CANARY_limit")) { api.register(this) }
        guarded { orders() }
        mounted { health() }
        mounted { get("/in") { } }
        route("/reports") { reports() }
        twice { get("/twice") { } }
        guarded { mounted { get("/deep") { } } }
    }
}

fun Application.extra() {
    api {
        pings()
        get("/ping") { }
    }
}

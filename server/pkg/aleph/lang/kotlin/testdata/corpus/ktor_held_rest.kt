package shop.held

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.plugins.ratelimit.RateLimitName
import io.ktor.server.plugins.ratelimit.rateLimit
import io.ktor.server.resources.get
import io.ktor.server.resources.post
import io.ktor.server.routing.*

fun Route.users() {
    get("/users") { }
    route("/users/{id}") { details() }
}

fun Route.details() {
    get { }
}

class Api {
    fun register(route: Route) = with(route) {
        get("/login") { }
    }
}

fun Route.orders() {
    get("/orders") { }
}

fun Route.health() {
    get("/health") { }
}

fun Route.reports() {
    reportGet<Reports.Wip>("CANARY_wip") { }
    reportGet<Reports.Done>("CANARY_done") {
    }
    reportBoth<Reports.Wip> { }
}

fun Route.guarded(build: Route.() -> Unit) {
    rateLimit(RateLimitName("CANARY_heavy"), build)
}

fun Route.mounted(build: Route.() -> Unit) {
    route("/m") { build() }
}

fun Route.twice(build: Route.() -> Unit) {
    route("/once") { build() }
    route("/again") { build() }
}

inline fun <reified R : Any> Route.reportGet(name: String, noinline body: suspend RoutingContext.() -> Unit) {
    get<R> { body() }
}

inline fun <reified R : Any> Route.reportBoth(noinline body: suspend RoutingContext.() -> Unit) {
    get<R> { body() }
    post<R> { body() }
}

@Resource("/r")
class Reports {
    @Resource("wip")
    class Wip(val parent: Reports = Reports())

    @Resource("done")
    class Done(val parent: Reports = Reports())
}

fun Route.pings() {
    get("/pings") { }
}

fun Application.api(build: Route.() -> Unit) = routing {
    route("/app") { build() }
}

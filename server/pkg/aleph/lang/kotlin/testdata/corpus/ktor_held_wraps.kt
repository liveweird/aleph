package shop.held

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.plugins.ratelimit.RateLimitName
import io.ktor.server.plugins.ratelimit.rateLimit
import io.ktor.server.resources.get
import io.ktor.server.resources.post
import io.ktor.server.routing.Route
import io.ktor.server.routing.RoutingContext
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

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

fun Application.api(build: Route.() -> Unit) = routing {
    route("/app") { build() }
}

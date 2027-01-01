package shop.reports

import io.ktor.server.resources.get
import io.ktor.server.routing.Route
import io.ktor.server.routing.RoutingContext

inline fun <reified T : Any> Route.reportGet(noinline body: suspend RoutingContext.(T) -> Unit) {
    get<T> { body(it) }
}

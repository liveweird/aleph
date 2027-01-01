package shop.held

import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.route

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

fun Route.pings() {
    get("/pings") { }
}

package shop.web

import io.ktor.resources.Resource
import shop.reports.reportGet
import io.ktor.server.resources.get
import io.ktor.server.routing.Route
import io.ktor.server.routing.get

@Resource("/wip")
class Wip

// What stands in a function that no call is given, or outside every function, is counted and not made.
val top: Route.() -> Unit = { reportGet<Wip> { } }

val plain: Route.() -> Unit = { reportGet { wip: Wip -> } }

// A function that nothing says the receiver of.
val untyped = { reportGet<Wip> { } }

// In a function on a route the name is certain, and what that value is run on is not.
fun Route.kept() {
    val later = { reportGet<Wip> { } }
}

fun inside(route: Route) {
    val held: Route.() -> Unit = { reportGet<Wip> { } }
}

lateinit var shared: Route

val handed = shared.get("/x", handler)

val literal = shared.get("/x", "text")

class Started(route: Route) {
    init {
        route.get("/started", handler)
    }
}

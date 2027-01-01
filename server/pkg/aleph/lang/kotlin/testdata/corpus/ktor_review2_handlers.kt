package shop.web

import io.ktor.server.application.Application
import io.ktor.server.routing.Route
import io.ktor.server.routing.RoutingContext
import io.ktor.server.routing.RoutingHandler
import io.ktor.server.routing.get
import io.ktor.server.routing.put
import io.ktor.server.routing.route
import io.ktor.server.routing.routing
import library.libraryBlock

suspend fun served(context: RoutingContext) = Unit

// What serves the route may follow the path in the parentheses; what cannot be that makes no endpoint.
fun Application.handlers(
    shared: suspend RoutingContext.() -> Unit, other: RoutingHandler, later: Any, count: Int, named: String,
) {
    val literal = 2
    routing {
        get("/reference", ::served)
        get("/typed", shared)
        get("/lambda", { })
        get("/call", makes())
        get("/name", elsewhere)
        get("/alias", other)
        put("/number", 1L)
        put("/self", this)
        put("/template", "at $named")
        put("/value", count)
        put("/local", literal)
        route("/in") {
            libraryBlock {
                get("/lost", elsewhere)
            }
        }
    }
    HashMap<String, Any>().apply {
        routing {
            route("/v1") {
                put("s3cr3t-token", 1L)
                get("/apply", elsewhere)
                get("/mapref", ::served)
                get("/maplambda", { })
            }
        }
    }
    buildMap<String, Route> {
        routing {
            route("/a") {
                put("a", this)
                get("/map", elsewhere)
            }
        }
    }
}

class Registry : HashMap<String, Any>() {
    fun Route.register() {
        put("k", 1)
        get("/registered", elsewhere)
    }
}

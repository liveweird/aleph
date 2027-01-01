package shop.web

import io.ktor.client.HttpClient
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.route
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

class Cache {
    fun get(key: String, make: () -> Unit) = make()

    fun handle(make: () -> Unit) = make()
}

// A request of a client is no route, even where its verb is linked to that of the routing, nor is a function of the
// program's own of a verb's name.
fun Route.notRoutes(client: HttpClient, cache: Cache) {
    client.get("/elsewhere") { }
    cache.get("/own") { }
    cache.handle { }
}

fun Route.unread(version: String) {
    post(Regex("CANARY_regex")) { }
    post("/templated/$version") { }
    post("postgresql://admin:CANARY_password@db/shop") { }
    post("/token?key=CANARY_key") { }
}

fun handed(routes: Route) {
    routes.post("/handed") { }
}

// A `handle` is the route's only where the function right around it is given to a route.
fun Route.handles(cache: Cache, names: List<String>) {
    route("/handles") {
        with(cache) { handle { } }
        names.forEach { handle { } }
    }
    route("/local") {
        fun handle(make: () -> Unit) = make()
        handle { }
    }
}

// A route is declared on a route and is given what serves it: a member of another type that the platform
// links to the verb of the file is none, nor is a call with a text alone.
fun members(row: Any?, names: List<String>) {
    val checked = ((row as? JsonObject)?.get("checkId") as? JsonPrimitive)
    names.get("/of/a/value") { }
    (row as? JsonObject)?.get("/of/a/cast") { }
}

fun Route.unserved() {
    get("/nothing-serves-it")
}

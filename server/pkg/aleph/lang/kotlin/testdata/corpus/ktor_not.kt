package shop.web

import io.ktor.client.HttpClient
import io.ktor.client.request.get
import io.ktor.server.routing.Route
import io.ktor.server.routing.post

class Cache {
    fun get(key: String, make: () -> Unit) = make()

    fun handle(make: () -> Unit) = make()
}

// A request of a client is no route, nor is a function of the program's own of a verb's name.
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

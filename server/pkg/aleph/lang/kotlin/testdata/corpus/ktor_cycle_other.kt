package shop.cycle

import io.ktor.server.routing.Route
import io.ktor.server.routing.get

fun Route.pong() {
    get("/pong") { }
    ping()
}

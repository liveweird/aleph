package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.get
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.route
import io.ktor.server.routing.routing
import shop.routes.BASE
import shop.routes.Routes

const val ITEMS = "/items"
val LOOSE = "/loose"

@Resource("/users")
class Users

// Routes of every form that a followed call is written in.
fun Application.shop(path: String, client: HttpClient, map: Map<String, String>) {
    routing {
        route("/api") {
            get {
                answer()
            }
            get<Users> {
                answer()
            }
            get("/plain") { answer() }
            post() { answer() }
            get(ITEMS) {
                answer()
            }
            post(BASE + "/x") { }
            post(Routes.ORDERS) { }
            post(path) { }
            post(path = "/named") { }
            post("$ITEMS/{id}") { }
            post(Regex("CANARY_regex")) { }
            get(LOOSE) { }
            val local = "/local"
            get(local) { }
        }
    }
    client.get("/elsewhere")
    map
        .get(
            "CANARY_key",
        )
}

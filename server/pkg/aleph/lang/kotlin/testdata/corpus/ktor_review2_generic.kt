package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.*
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.head
import io.ktor.server.routing.options
import io.ktor.server.routing.post
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

@Resource("/users")
class Users

class Body

// The routing has no `get`, `delete`, `head` or `options` with a type argument: these are typed routes,
// also where the imports name the verbs of the routing. Only `post`, `put` and `patch` take a body's type.
fun Application.generic() {
    routing {
        get<Users> { }
        delete<Users> { }
        head<Users> { }
        options<Users> { }
        route("/v2") {
            get<Users> { }
        }
        post<Body> { }
    }
}

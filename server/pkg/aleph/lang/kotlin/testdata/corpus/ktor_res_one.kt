package shop.res

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.get
import io.ktor.server.routing.post
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

fun Application.res() {
    routing {
        get<UserById> { }
        get<Roles> { }
        get<Orders> { }
        post(AUDIT) { }
        get<Under> { }
        route(ADMIN) {
            get<UserById> { }
        }
    }
}

@Resource("roles")
class Roles(val parent: UserById)

@Resource("under")
class Under(val parent: Broken)

@Resource("{id}")
class UserById(val parent: Users = Users(), val key: Key)

@Resource(ORDERS)
class Orders

@Resource("/users")
class Users

const val ORDERS = "/v2/orders"
const val AUDIT = "/audit/log"
const val ADMIN = "/admin"

class Key(val raw: String)

package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.delete
import io.ktor.server.resources.get
import io.ktor.server.resources.post
import io.ktor.server.resources.put
import io.ktor.server.resources.resource
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

const val ORDERS = "/orders"

@Resource("/users")
class Users {
    @Resource("{id}")
    class Id(val parent: Users = Users(), val id: Long, val tags: List<String> = emptyList()) {
        @Resource("/roles")
        class Roles(val parent: Users.Id, val page: Int? = null, val name: String = "CANARY_default")
    }
}

// The parent is what the property says, not the class around.
@Resource("/audit")
class Audit(val of: Users.Id) {
    @Resource("/detached")
    class Detached
}

@Resource(ORDERS)
class Orders

@Resource("/pair")
class Pair(val first: Users, val second: Orders)

@Resource("/loose")
class Loose {
    val parent = Users()
}

@Resource("slashed/")
class Slashed

@Resource("/under")
class Under(val parent: Slashed)

@Resource("bare")
class Bare(val parent: Orders)

class Plain

fun Application.typed() {
    routing {
        get<Users> { }
        get<Users.Id> {
            answer()
        }
        get<Users.Id.Roles> { }
        post<Audit> { }
        get<Audit.Detached> { }
        put<Orders> { }
        get<Pair> { }
        get<Loose> { }
        get<Under> { }
        delete<Bare> { }
        get<Plain> { }
        route("/v2") {
            get<Users> { }
        }
        resource<Slashed> {
            handle { }
        }
    }
}

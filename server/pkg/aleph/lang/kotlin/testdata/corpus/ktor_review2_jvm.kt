package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.get
import io.ktor.server.routing.routing

@Resource("/users")
class Users

// Without the serialization in sight the mark is that of the JVM: the property is a parent.
@Resource("/right")
class Right {
    @Transient
    val parent: Users = Users()
}

fun Application.jvm() {
    routing { get<Right> { } }
}

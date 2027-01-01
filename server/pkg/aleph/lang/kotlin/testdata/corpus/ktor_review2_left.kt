package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.get
import io.ktor.server.routing.routing
import kotlinx.serialization.*

@Resource("/users")
class Users

// With both packages in sight the mark may be that of the JVM, which leaves nothing out.
@Resource("/left")
class Left {
    @Transient
    val parent: Users = Users()
}

// What cannot name a parent says nothing, whatever its mark means.
@Resource("/noted")
class Noted {
    @Transient
    val note: String = ""
}

fun Application.left() {
    routing {
        get<Left> { }
        get<Noted> { }
    }
}

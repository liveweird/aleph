package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.get
import io.ktor.server.routing.routing
import io.ktor.server.routing.RoutingContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.Transient
import shop.web.far.FarParent

@Resource("/users")
class Users

typealias Parent = Users

@Resource("alias/{id}")
class ByAlias(val parent: Parent)

@Resource("far/{id}")
class ByFar(val parent: FarParent)

@Serializable
open class Base {
    val parent: Users = Users()
}

@Resource("inherited")
class Inherited : Base()

@Resource("constructed")
class Constructed : Base {
    constructor() : super()
}

interface Tagged

@Resource("tagged")
class TaggedOne(val parent: Users) : Tagged

// What is not written for a class that is serialized is no parent of it.
@Resource("/computed")
class Computed {
    val parent: Users
        get() = Users()
}

@Resource("/left")
class Left {
    @Transient
    val parent: Users = Users()
}

@Resource("/lazy")
class Lazily {
    val parent: Users by lazy { Users() }
}

@Resource("stored")
class Stored {
    val parent: Users = Users()
        get() = field
}

val handler: suspend RoutingContext.(Users) -> Unit = { }

fun Application.resources() {
    routing {
        get<ByAlias> { }
        get<ByFar> { }
        get<Inherited> { }
        get<Constructed> { }
        get<TaggedOne> { }
        get<Computed> { }
        get<Left> { }
        get<Lazily> { }
        get<Stored> { }
    }
}

fun Application.handled() {
    routing {
        get<Users>(handler)
    }
}

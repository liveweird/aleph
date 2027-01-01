package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.get as typedGet
import io.ktor.server.routing.Route
import io.ktor.server.routing.get as plainGet
import io.ktor.server.routing.route as under
import io.ktor.server.routing.routing

@Resource("/named")
class Named

inline fun <reified R : Any> Route.reportGet(noinline body: suspend RoutingContext.() -> Unit) {
    typedGet<R> { body() }
}

// A function under another name is what it is declared as; a type that is not written is not read.
fun Application.renamed() {
    routing {
        under("/a") { plainGet("/x") { } }
        typedGet<Named> { }
        under("/b") { reportGet { named: Named -> } }
    }
}

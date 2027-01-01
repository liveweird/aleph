package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.get as fetch
import io.ktor.server.routing.get as fetch
import io.ktor.server.routing.routing

@Resource("/accounts")
class Accounts

// Both verbs of one name under one other: the shape of each call says which it is.
fun Application.fetched() {
    routing {
        fetch("/plain") { }
        fetch<Accounts> { }
    }
}

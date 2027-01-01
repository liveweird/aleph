package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.get
import io.ktor.server.routing.get
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

@Resource("/accounts")
class Accounts

// Which of the two functions of one name a call is says its shape.
fun Application.bare() {
    routing { route("/bare") { get { } } }
}

fun Application.pathed() {
    routing { route("/pathed") { get("/p") { } } }
}

fun Application.typed() {
    routing { route("/typed") { get<Accounts> { } } }
}

fun Application.taking() {
    routing { route("/taking") { get { accounts: Accounts -> } } }
}

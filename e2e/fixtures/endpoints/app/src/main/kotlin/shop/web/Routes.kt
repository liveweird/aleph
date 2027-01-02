package shop.web

import io.ktor.server.application.Application
import io.ktor.server.application.call
import io.ktor.server.response.respondText
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.route
import io.ktor.server.routing.routing
import shop.data.OrderSource
import shop.data.StoredOrders
import shop.data.UserStore
import shop.data.VisitLog

fun Application.shop(hook: String) {
    routing {
        users(StoredOrders())
        status(hook)
    }
}

fun Route.users(source: OrderSource) {
    route("/users") {
        get {
            VisitLog.note("users")
            call.respondText("${UserStore.count()}")
        }
        post {
            UserStore.add("new")
        }
    }
    get("/orders/latest") {
        call.respondText("${source.latest()}")
    }
}

fun Route.status(hook: String) {
    get("/users") {
        call.respondText("${UserStore.count()}")
    }
    get("/health") {
        call.respondText(Health.word())
    }
    get(hook) {
        call.respondText("hooked")
    }
}

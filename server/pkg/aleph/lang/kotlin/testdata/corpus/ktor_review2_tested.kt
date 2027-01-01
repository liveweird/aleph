package shop.web

import io.ktor.server.testing.*
import io.ktor.server.routing.*

fun tried() = testApplication {
    routing {
        get("/tried") { }
    }
    application {
        routing {
            get("/given", elsewhere)
        }
    }
}

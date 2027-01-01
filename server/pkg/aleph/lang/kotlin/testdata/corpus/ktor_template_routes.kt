package shop.web

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.*
import io.ktor.server.resources.get
import io.ktor.server.routing.*
import io.ktor.server.routing.get

@Resource("$API/things")
class Things

fun Application.templates(prefix: String) {
    routing {
        get(MFA_PATH) { }
        post(SSO_START_PATH) { }
        get("$CONFORMANCE_PATH/due") { }
        get("${Paths.USERS}/{id}") { }
        route("$API/v2") {
            get("/x") { }
        }
        get("$QUERY/secret") { }
        get("$prefix/x") { }
        get<Things> { }
    }
}

package shop.web

import io.ktor.client.HttpClient
import io.ktor.server.application.Application
import io.ktor.server.response.respond
import io.ktor.server.routing.Route
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.head
import io.ktor.server.routing.put
import io.ktor.server.routing.route
import io.ktor.server.routing.routing
import kotlinx.serialization.json.buildJsonObject

// A map, a builder of JSON and a client have functions of the names of the verbs: nothing of them is a route.
fun Application.receivers() {
    routing {
        put("/x") { call.respond(buildMap { put("status", "CANARY_ok") }) }
        get("/y") {
            val inner = HashMap<String, Long>().apply { put("CANARY_inner", 1L) }
            route("/CANARY_dynamic") { get("/CANARY_deeper") { } }
        }
    }
}

fun Application.map() {
    val users = HashMap<String, Long>().apply {
        put("CANARY_map_token", 1L)
        get("CANARY_map_get")
        delete("CANARY_map_delete")
        put("CANARY_map_block") { }
        head("CANARY_map_head")
    }
}

fun Application.json() {
    val sent = buildJsonObject {
        put("CANARY_json_token", 1L)
        get("CANARY_json_get")
        delete("CANARY_json_delete")
        put("CANARY_json_block") { }
        head("CANARY_json_head")
    }
}

fun Application.client() {
    HttpClient().apply {
        put("CANARY_client_token", 1L)
        get("CANARY_client_get")
        delete("CANARY_client_delete")
        put("CANARY_client_block") { }
        head("CANARY_client_head")
    }
}

// Inside a function on a route a map is still a map, and a route that is handed to a block is one.
fun Route.held(cache: HashMap<String, Long>, other: Route) {
    with(cache) { put("CANARY_with_map", 1L) }
    val loose: HashMap<String, Long>.() -> Unit = { put("CANARY_loose", 1L) }
    other.apply { get("/applied") { } }
    with(other) { get("/brought") { } }
    run { get("/run") { } }
}

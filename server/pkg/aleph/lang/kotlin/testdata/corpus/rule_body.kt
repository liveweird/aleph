package shop.body

import io.ktor.server.routing.*

class Docs(private var description: String) {
    fun request(block: () -> Unit) {}
    fun page() {}

    fun Route.mount() {
        get("users", {
            description = "list"
            request { }
        }) {
            page()
        }
    }
}

package shop

import io.ktor.server.routing.*
import shop.Tools.made
import shop.vendor.web.inject

object Tools

class Repo {
    fun inject() {}
    fun made() {}

    fun Route.mount() {
        get {
            inject()
            made()
        }
    }
}

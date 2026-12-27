package shop.older

import io.ktor.server.application.*
import io.ktor.server.routing.*

class Context { fun run() {} }

class Service(val context: Context, val subject: Context) {
    fun finish() {}
    fun launch() {}
    fun proceed() {}
    fun page() {}

    fun Route.mount() {
        get {
            finish()
            subject.run()
            launch()
            proceed()
            page()
        }
    }
}

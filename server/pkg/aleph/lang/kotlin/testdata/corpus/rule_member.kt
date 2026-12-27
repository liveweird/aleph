package shop.members

import io.ktor.server.routing.*
import org.jetbrains.exposed.v1.r2dbc.transactions.suspendTransaction

class Call { fun hi() {} }

val call: Call = Call()

fun exec(sql: String) {}

fun tally(x: Int) {}

fun Route.mount() {
    get {
        call.hi()
        tally(1)
    }
}

suspend fun load() {
    suspendTransaction {
        exec("x")
        tally(2)
    }
    exec("y")
}

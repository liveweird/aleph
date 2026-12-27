package shop.other

import io.ktor.server.application.*
import io.ktor.server.routing.get
import kotlinx.coroutines.*
import some.lib.*
import some.lib.suspendTransaction

class Lists {
    fun size(): Int = 0

    private fun active(): Boolean = true

    fun one() {
        listOf(Lists()).first().size()
    }

    fun two() = suspendTransaction {
        active()
    }

    fun three(goals: Any) {
        goals.update {
            active()
        }
        goals.attributes[Lists()].size()
    }
}

class AttributeKey<T>

val Mine = AttributeKey<Lists>()

abstract class Table {
    fun update(block: () -> Unit) {}
}

object Shelf : Table() {
    val title = 1
}

fun four(box: Any) {
    box.attributes[Mine].size()
    Shelf.update {
        title
    }
}

private fun call(): Int = 0

class Client {
    private fun size(): Int = 0

    fun six(client: Any) {
        client.get("/x") {
            size()
        }
    }
}

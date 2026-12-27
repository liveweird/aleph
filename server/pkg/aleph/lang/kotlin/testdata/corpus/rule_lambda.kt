package shop.lambdas

import kotlinx.coroutines.*
import org.jetbrains.exposed.v1.core.*
import org.jetbrains.exposed.v1.r2dbc.*

object Users : Table() {
    val name = varchar("n", 1)
}

class User(val n: String)
class Task

suspend fun Users.insert(user: User) {}

fun CoroutineScope.launch(task: Task) {}

suspend fun add() {
    Users.insert { it[name] = "x" }
}

fun go() = runBlocking {
    launch { }
}

suspend fun direct(user: User) {
    Users.insert(user)
}

fun CoroutineScope.handed(task: Task) {
    launch(task)
}

fun interface Visitor {
    fun visit()
}

fun Users.each(visitor: Visitor) {}

fun Users.anything(value: Any) {}

fun walk() {
    Users.each { }
    Users.anything { }
}

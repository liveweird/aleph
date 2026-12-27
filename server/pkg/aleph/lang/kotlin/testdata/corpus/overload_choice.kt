package shop.choose

import com.acme.Text
import kotlinx.serialization.json.JsonElement

typealias Maybe = String?

fun passed(a: Int, b: Int, c: String): Int = a

class Store {
    fun upsert(id: Int, row: Int, payload: JsonElement) {}
    fun upsert(id: Int, row: Int, payload: String) {}
    fun keep(value: Any) {}
    fun keep(value: String) {}
    fun opt(value: Any?) {}
    fun opt(value: String) {}
    fun aliased(value: Maybe) {}
    fun aliased(value: Any) {}
    fun list(values: List<Int>) {}
    fun list(values: List<String>) {}
    fun json(raw: String) {}
    fun json(element: JsonElement) {}
    fun step(depth: Int, next: Int): Int = depth
    fun step(depth: Int, next: String): Int = depth
}

class Choices(private val store: Store) {
    fun literal() { store.upsert(1, 2, "x") }
    fun element(e: JsonElement) { store.upsert(1, 2, e) }
    fun unknown() { store.upsert(1, 2, other()) }
    fun narrow() { store.keep("x") }
    fun wide() { store.keep(1) }
    fun perhaps(s: String?) { store.opt(s) }
    fun named() { store.aliased("x") }
    fun typed(x: List<Int>) { store.list(x) }
    fun raw() { store.json("x") }
    fun parsed(e: JsonElement) { store.json(e) }
    fun foreign(t: Text) { store.json(t) }
    fun nested() {
        store.step(1, store.step(2, store.step(3, store.step(4, store.step(5, store.step(6, store.step(7, store.step(8, store.step(9, store.step(10, store.step(11, store.step(12, store.step(13, store.step(14, store.step(15, store.step(16, 0))))))))))))))))
    }
}

class Shelf {
    fun take(a: String, values: List<String>) {}
    fun take(a: String, value: Any) {}
    fun pick(values: List<String>) {}
    fun pick(values: Collection<Int>) {}
}

class Takes(private val shelf: Shelf) {
    fun elements() { shelf.take("a", listOf(1)) }
    fun numbers() { shelf.pick(listOf(1)) }
}

object Counted {
    fun count(n: Int, value: Long) {}

    fun either(k: Boolean) { count(1, if (k) 1 else 2) }
    fun chosen(k: Boolean) { count(2, when { k -> 1; else -> 2 }) }
    fun block() { count(3, run { 1 }) }
    fun held(value: Int) { count(4, value) }
}

fun count(n: Int, value: Any) {}

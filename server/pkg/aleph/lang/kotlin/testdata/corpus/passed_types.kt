// A lambda passed where a `fun interface` or an interface of the JDK is asked for, and a value of
// the JDK that only Java's rules would tell of.
package shop.lambdas

import java.util.Optional
import java.util.function.Consumer

fun interface Visit {
    fun visit(item: Item)
}

interface Plain {
    fun visit(item: Item)
}

fun interface Build {
    fun Item.build()
}

fun interface Pick<T> {
    fun pick(value: T): Boolean
}

fun interface Count {
    fun count(number: Int)
}

class Walker {
    fun numbers(consumer: Consumer<Int>) {}
    fun counted(count: Count) {}
    fun walk(visit: Visit) {}
    fun plain(plain: Plain) {}
    fun build(build: Build) {}
    fun consume(consumer: Consumer<Item>) {}
    fun least(consumer: Consumer<in Item>) {}
    fun order(comparator: Comparator<Item>) {}
    fun <T> generic(items: List<T>, pick: Pick<T>) {}
    fun picked(pick: Pick<Item>) {}

    fun ship() {}
    fun helper() {}

    fun use(db: Database, out: Outside, items: List<Item>, found: Optional<Item>) {
        walk { it.ship() }
        walk { item -> item.ship() }
        walk { helper() }
        build { ship() }
        consume { it.ship() }
        least { it.ship() }
        order { a, b -> a.weight() - b.weight() }
        generic(items) { it.hashCode() > 0 }
        picked { it.weight() > 0 }
        db.items { it.ship() }
        db.below { it.ship() }
        db.withStatement("a") { it.execute() }
        out.consumer { it.ship() }
        out.order { a, b -> a.weight() - b.weight() }
        found.get().ship()
    }
}

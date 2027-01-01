package shop.bare

import io.quarkus.hibernate.orm.panache.PanacheEntity
import io.quarkus.hibernate.orm.panache.PanacheRepository
import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import lib.Outside

class Hero

class Other

fun twice(block: () -> Unit) {}

fun scoped(block: Other.() -> Unit) {}

fun onHeroes(block: Heroes.() -> Unit) {}

class Heroes : PanacheRepository<Hero> {
    fun byName(n: String) = find("name", n)

    val all = listAll()

    fun plain() = twice { count() }

    fun other() = scoped { count() }

    fun unknown() = mystery { count() }

    val later: Other.() -> Unit = { count() }

    val after = count()

    fun made() = Widget()

    inner class Page {
        fun first() = findAll()
    }

    class Nested {
        fun first() = findAll()
    }

    fun job() = object : Runnable {
        override fun run() {
            flush()
        }
    }
}

fun Heroes.strong() = list("level > ?1", 5)

object Registry : PanacheRepository<Hero> {
    fun all() = listAll()
}

class Service {
    fun a(h: Heroes) = with(h) { count() }

    fun b() = onHeroes { count() }
}

class Villain : PanacheEntity() {
    companion object : PanacheCompanion<Villain> {
        fun byName(n: String) = find("name", n)
    }

    fun keep() {
        persist()
    }
}

fun outside() = Villain.findById(1L)

open class Base : Outside() {
    fun known() {}
}

class Local {
    companion object : Base()
}

fun local() = Local.known2()

fun shadowed() = Local.known()

class Bare {
    companion object
}

fun bare() = Bare.findById(1L)

enum class Level {
    LOW;

    companion object : Outside() {
        fun all() = values()

        fun other() = taken()
    }
}

class Late : PanacheRepository<Hero> {
    val anonymous = fun Other.() {
        count()
    }

    val after = listAll()
}

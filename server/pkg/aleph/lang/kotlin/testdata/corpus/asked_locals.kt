package demo

import jakarta.persistence.EntityManager

// A text that a function first puts in a `val` is read where the `val` is passed. The text a row of the test
// shows is the one of the local that the name means there.
const val CONSTANT = "select constant"

class Locals(val em: EntityManager) {
    val q = "select property"

    fun literal() {
        val q = "select literal"
        em.createQuery(q)
    }

    fun raw() {
        val q = """
            select *
            from raw
        """.trimIndent()
        val margin = """
            |select margin
        """.trimMargin()
        em.createNativeQuery(q, Any::class.java)
        em.createNativeQuery(margin)
    }

    fun joined() {
        val q: String = "select " + ("three " + "parts")
        em.createQuery(q)
        em.createQuery(((q)))
        em.createQuery(q).createQuery(q)
    }

    fun notALocal(parameter: String) {
        em.createQuery(q)
        em.createQuery(CONSTANT)
        em.createQuery(parameter)
        em.createQuery(this.q)
    }

    fun notFixed(table: String) {
        var changed = "select var"
        var kept = "select var kept"
        lateinit var late: String
        val later: String
        later = "select later"
        changed = table
        em.createQuery(changed)
        em.createQuery(kept)
        em.createQuery(late)
        em.createQuery(later)
    }

    fun notAText(table: String) {
        val template = "select $table"
        val named = "select " + table
        val computed = String.format("select %s", table)
        val delegated by lazy { "select lazy" }
        val (first, second) = "select first" to "select second"
        val chained = named
        em.createQuery(template)
        em.createQuery(named)
        em.createQuery(computed)
        em.createQuery(delegated)
        em.createQuery(second)
        em.createQuery(chained)
    }

    fun notAlone() {
        val q = "select alone"
        em.createQuery(query = q)
        em.createQuery(q as String)
        em.createQuery(q + " where x")
        em.createQuery(q.trim())
        em.createQuery("select $q")
    }

    // A `val` cannot be assigned: a file that does so anyway gives no text for it.
    fun assigned(table: String) {
        val q = "select assigned"
        em.createQuery(q)
        q = table
        val r = "select added"
        r += table
        em.createQuery(r)
    }

    fun declaredAfter() {
        em.createQuery(q)
        val q = "select later"
        em.createQuery(q)
    }

    fun siblings(table: String, more: Boolean) {
        if (more) {
            val q = "select first"
            em.createQuery(q)
        } else {
            val q = "select second"
            em.createQuery(q)
        }
        em.createQuery(q)
        run {
            val q = table
            em.createQuery(q)
        }
    }

    fun inner(more: Boolean, list: List<String>) {
        val q = "select outer"
        if (more) {
            em.createQuery(q)
        }
        for (other in list) em.createQuery(q)
        list.forEach { em.createQuery(q) }
        with(list) { em.createNativeQuery(q) }
        val f = fun() { em.createQuery(q) }
        fun local() {
            em.createQuery(q)
        }
        object : Runnable {
            override fun run() {
                em.createQuery(q)
            }
        }
        class Inside {
            fun inClass() {
                em.createQuery(q)
            }
        }
    }

    // A class written here may inherit a property of the name: only its own locals are read in it.
    fun aroundClasses(list: List<String>) {
        val q = "select around"
        object {
            fun plain() {
                em.createQuery(q)
            }
        }
        object : Runnable {
            override fun run() {
                val own = "select within"
                list.forEach { em.createQuery(own) }
                fun nested() {
                    em.createQuery(own)
                }
                em.createQuery(q)
            }
        }
        class Sub : Base(em.createQuery(q))
        em.createQuery(q)
    }

    fun shadowed(table: String, list: List<String>) {
        val q = "select outer"
        if (table.isEmpty()) {
            val q = table
            em.createQuery(q)
        }
        run {
            val q = "select inner"
            em.createQuery(q)
        }
        run {
            var q = "select var"
            em.createQuery(q)
        }
        list.forEach { q -> em.createQuery(q) }
        list.forEach { (q, other) -> em.createQuery(q) }
        for (q in list) em.createQuery(q)
        try {
        } catch (q: Exception) {
            em.createQuery(q)
        }
        when (val q = table) {
            else -> em.createQuery(q)
        }
        val f = fun(q: String) { em.createQuery(q) }
        fun local(q: String) {
            em.createQuery(q)
        }
        em.createQuery(q)
    }

    fun hiddenByProperty(table: String) {
        val q = "select hidden"
        object {
            val q = "select member"
            fun objectProperty() {
                em.createQuery(q)
            }
        }
        class Held(val q: String) {
            fun constructorProperty() {
                em.createQuery(q)
            }
        }
        object {
            fun objectParameter(q: String) {
                em.createQuery(q)
            }
        }
        object {
            fun objectOwnText() {
                val q = "select inside"
                em.createQuery(q)
            }
        }
        em.createQuery(q)
    }

    fun implicit(list: List<String>, o: Any) {
        val it = "select it"
        list.forEach { em.createQuery(it) }
        em.createQuery(it)
        val q = "select tested"
        em.createQuery(q)
        if (q is String) em.createQuery(q)
    }
}

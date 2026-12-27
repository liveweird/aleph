package shop.access

// The grammar puts an accessor written on the line of its property inside the property, and one
// written further down beside it. Each form here belongs to its property either way.

annotation class Mark(val why: String)

class Server {
    val port = 80
    var limit = 1
    fun open(): Int = 1
    fun close(value: Int) {}
}

class Gate(private val server: Server) {
    val sameLine: Int get() = server.port
    val ownLine: Int
        get() = server.port
    val block: Int get() { return server.open() }
    var both: Int get() = server.port; set(value) { server.close(value) }
    var setFirst: Int = 0; set(value) { server.limit = value }; get() = server.open()
    val typed: Int get(): Int = server.port
    val noted: Int /* between */ get() = server.open()
    val spaced: Int // between
        /* and between */
        get() = server.port
    val marked: Int @Mark("same") get() = server.port
    val markedBelow: Int
        @Mark("below")
        get() = server.port
    private val hidden: Int private get() = server.open()
    var guarded: Int = 0; private set
    var guardedBelow: Int = 0
        private set
    val kept: Int = server.port; get() = field + server.open()

    // Without a written type, the getter is what tells it.
    val inferred get() = Server()
    val inferredBelow
        get() = Server()
    val started = Server(); get() = field
    fun use() {
        inferred.open()
        inferredBelow.close(1)
        started.open()
    }

    // The backing field and the setter's parameter have the type of the property.
    var sink: Server = Server(); set(given) { field.close(given.port); field = given }
    var sinkBelow: Server = Server()
        set(given) {
            field.close(given.port)
            field = given
        }
    var named: Server = Server(); set(given: Server) { given.open() }; get() { return field.also { it.open() } }

    // A declaration inside an accessor is inside the property.
    val built: Int get() { fun twice(): Int = server.port; return twice() }
    val anonymous: Any get() = object { fun use() = server.open() }
}

// The receiver of an extension property is implicit in its accessors.
val Server.doubled: Int get() = port + this.open()
val Server.doubledBelow: Int
    get() = port + this.open()
var Server.bound: Int get() = limit; set(value) { limit = value; close(value) }
var Server.boundBelow: Int
    get() = limit
    set(value) {
        limit = value
        close(value)
    }
var Server.swapped: Int set(value) { limit = value }; get() = limit
val <T : Server> List<T>.head: Int get() = this[0].port
val <T : Server> List<T>.headBelow: Int
    get() = this[0].port
// A type parameter of the property is one in its accessors, whatever else has the name.
class Item
val <Item> List<Item>.lead: Item get() = this.first() as Item
val <Item> List<Item>.leadBelow: Item
    get() = this.first() as Item

interface Door {
    val id: Int get() = 1
    val label: String get() = "d$id"
    val missing: Int
    // An accessor without a body leaves it abstract.
    val bare: Int get
    val bareBelow: Int
        get
}

object Yard {
    val gate: Server get() = Server()
}

class Slim(val server: Server) { val port: Int get() = server.port }

class Held {
    companion object {
        val shared: Int get() = Yard.gate.port
    }
}

enum class Side {
    LEFT {
        val width: Int get() = Yard.gate.port
    },
}

val outer = object {
    val inner: Int get() = Yard.gate.open()
}

val top: Int get() = Yard.gate.port
var topVar: Int = 0
    get() = field + Yard.gate.port
    set(value) {
        field = value
    }

// What makes an accessor hard to read is the property's.
class Scores(private val server: Server) {
    val branched: Int get() = if (server.port > 0 && server.open() > 1) 1 else 2
    val branchedBelow: Int
        get() = if (server.port > 0 && server.open() > 1) 1 else 2
    val looped: Int get() { for (at in 0..server.port) { if (at > 1) return at }; return 0 }
    val passed: Int get() = listOf(server).count { if (it.port > 0) true else false }
    var chosen: Int = 0; set(value) { field = when (value) { 0 -> server.port; else -> value } }
}

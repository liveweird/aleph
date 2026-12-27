package shop.casts

open class Node

class Leaf : Node() {
    fun paint() {}

    fun side(): Car = Car()

    val tint = 1
}

class Car {
    fun go() {}
}

class Bus {
    fun go() {}
}

fun side(): Bus = Bus()

fun Node.paint() {}

val Node.tint: Int get() = 0

class Holder(val child: Node)

fun early(node: Node) {
    if (node !is Leaf) return
    node.paint()
}

fun cast(node: Node) {
    node as Leaf
    node.tint
}

fun path(holder: Holder) {
    if (holder.child is Leaf) holder.child.paint()
}

fun reassigned() {
    var node: Node = Node()
    node = Leaf()
    node.paint()
}

fun declared() {
    val node: Node = Leaf()
    node.paint()
}

fun right(node: Node) {
    if (node is Leaf) node.paint()
}

fun same(node: Node, other: Node) {
    if (node == other) node.paint()
}

fun Node.pick() = if (this is Leaf) side() else null

fun bound(node: Node) {
    when (val other = node) {
        !is Leaf -> {}
        else -> {
            other.paint()
            node.paint()
        }
    }
}

fun Node.asserted() {
    assertIs<Leaf>(this)
    side()
}

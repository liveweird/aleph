package shop.guesses

import org.acme.Gadget
import org.acme.Widget

class Sum {
    fun print() {}
}

class Cash {
    operator fun minus(other: Cash): Sum = Sum()

    fun print() {}
}

fun spend(a: Cash, b: Cash) {
    with(a - b) {
        print()
    }
    (a - b).run {
        print()
    }
}

interface Action : () -> Unit

fun report() {}

class Desk(val report: Action) {
    fun go() {
        report()
    }
}

class Runner {
    operator fun invoke() {}
}

class Till {
    operator fun minus(other: Till): Runner = Runner()
}

fun task() {}

class Holder(a: Till, b: Till) {
    val task = a - b

    fun go() {
        task()
    }
}

class Engine {
    fun start() {}
}

class Car {
    fun start() {}
}

fun side(): Car = Car()

open class Shape

class Square : Shape() {
    fun side(): Engine = Engine()
}

fun Shape.pick() = if (this is Square) side() else TODO()

fun drive(shape: Shape) {
    shape.pick().start()
}

fun Double.show() {}

fun Int.show() {}

fun Char.show() {}

fun mixed() {
    (1 + 2.0).show()
    ('b' - 'a').show()
    (0..5L).forEach { it.show() }
}

fun Shape.several(): Int {
    when (this) {
        is Square, is Round -> side()
        else -> {}
    }
    return 0
}

class Round : Shape()

fun Shape.negated(): Int {
    when (this) {
        !is Square -> {}
        else -> side()
    }
    return 0
}

enum class Op {
    PLUS {
        override fun sym() = "+"

        fun twice() {
            this.sym()
        }
    };

    open fun sym() = "?"
}

class State(val error: Throwable?) {
    fun fail() {
        error("boom")
    }
}

class Form {
    fun fill() {}
}

class Panel : Widget()

fun <T : Gadget> T.configure(block: Form.() -> Unit) {}

fun <T : Gadget> T.each(block: (Form) -> Unit) {}

fun <T : Gadget> T.later(block: () -> Unit) {}

class Screen {
    fun refresh() {}

    fun go(panel: Panel) {
        panel.configure {
            fill()
        }
        panel.each {
            it.fill()
        }
        panel.later {
            refresh()
        }
    }
}

fun one(): () -> Form = TODO()

class Other {
    fun fill() {}
}

fun two(): () -> Other = TODO()

fun either(flag: Boolean) {
    (if (flag) one() else two())().fill()
}

fun Double.wide() {}

fun Int.whole() {}

fun sizes() {
    1.5f.wide()
    3000000000.whole()
}

operator fun Gadget.plus(other: Gadget): Gadget = this

fun render() {}

fun pay(gadget: Gadget) {
    with(gadget + gadget) {
        render()
    }
}

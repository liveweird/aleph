package shop.typed

// A type written on the getter is the property's, whatever the getter's expression makes.

open class Base {
    open fun m(): Int = 1
}

class Sub : Base() {
    override fun m(): Int = 2
    fun only(): Int = 3
}

fun Base.only(): Int = 4

class Left {
    fun left(): Int = 1
}

class Right {
    fun right(): Int = 1
}

fun pick(value: Base): Left = Left()

fun pick(value: Sub): Right = Right()

class Held {
    val sameLine get(): Base = Sub()
    val below
        get(): Base = Sub()

    fun onTheLine() {
        sameLine.m()
        sameLine.only()
        pick(sameLine).left()
    }

    fun furtherDown() {
        below.m()
        below.only()
        pick(below).left()
    }
}

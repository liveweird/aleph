package shop.circle

import shop.circle.State.*

open class Base {
    fun helper() {}
}

fun helper() {}

sealed class State : Base(), Serializable {
    class On : State()

    fun go() {
        helper()
    }
}

fun use(s: State) {
    s.helper()
}

fun Any.helper() {}

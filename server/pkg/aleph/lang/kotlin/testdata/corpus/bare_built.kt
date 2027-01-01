package shop.bare.built

import lib.Outside
import shop.bare.built.Missing

class Request

// Every type is explained: declared, nested, a parameter, given by the language, or imported by name,
// also where that names nothing.
class Service<T> : Outside() {
    class Inner

    @Suppress("unused")
    fun made(a: T, b: Inner, c: Missing, d: Request): String {
        helloReply { }
        register() { }
        find("x")
        each(1) { }
        return "x"
    }
}

package shop.deep

class P {
    fun p() = P()

    fun last() {}
}

fun a() = P().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p()

fun b() = a().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p()

fun c() = b().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p().p()

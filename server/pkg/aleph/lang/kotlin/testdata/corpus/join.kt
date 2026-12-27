package shop.join

sealed class Animal {
    fun speak() {}
}

class Dog : Animal()
class Cat : Animal()

interface Named

open class Pet {
    fun feed() {}
}

class Hamster : Pet(), Named
class Parrot : Pet(), Named

open class Tool {
    fun sharpen() {}
}

class Saw : Tool(), java.io.Closeable
class Drill : Tool(), java.io.Closeable

open class Box<T> {
    fun shut() {}
}

class IntBox : Box<Int>()
class TextBox : Box<String>()

sealed class Failure : Exception() {
    fun report() {}
}

class Lost : Failure()
class Late : Failure()

class Use {
    fun plain(c: Boolean) {
        val a = if (c) Dog() else Cat()
        a.speak()
    }

    fun chosen(n: Int) {
        val b = when (n) {
            1 -> Dog()
            2 -> Cat()
            else -> Dog()
        }
        b.speak()
    }

    fun outside(c: Boolean) {
        val f = if (c) Lost() else Late()
        f.report()
    }

    fun two(c: Boolean) {
        val p = if (c) Hamster() else Parrot()
        p.feed()
    }

    fun closeable(c: Boolean) {
        val t = if (c) Saw() else Drill()
        t.sharpen()
    }

    fun generic(c: Boolean) {
        val x = if (c) IntBox() else TextBox()
        x.shut()
    }

    fun doubtful(c: Boolean) {
        val y = if (c) Dog() else other()
        y.speak()
    }

    fun many(n: Int) {
        val z = if (n == 0) Dog() else if (n == 1) Cat() else if (n == 2) Dog() else if (n == 3) Cat() else if (n == 4) Dog() else if (n == 5) Cat() else if (n == 6) Dog() else if (n == 7) Cat() else if (n == 8) Dog() else if (n == 9) Cat() else if (n == 10) Dog() else if (n == 11) Cat() else if (n == 12) Dog() else if (n == 13) Cat() else if (n == 14) Dog() else if (n == 15) Cat() else Dog()
        z.speak()
    }
}

enum class Colour : Named { RED }
enum class Size : Named { LARGE }
class Plain : Named

val Named.name: String get() = "named"

class Shown {
    fun enums(c: Boolean) {
        val e = if (c) Colour.RED else Size.LARGE
        e.name
    }

    fun mixed(c: Boolean) {
        val m = if (c) Colour.RED else Plain()
        m.name
    }
}

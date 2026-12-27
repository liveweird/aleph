package shop.choice

fun weigh(crate: Crate) = 4

fun stamp(crate: Crate) = 5

open class Depot {
    fun store(label: Label) {}
}

class Dock : Depot() {
    fun store(count: Int) {}

    fun print(text: String) {}

    fun work(parcel: Parcel, label: Label) {
        weigh(parcel)
        print(label)
        store(label)
        this.store(label)
        store(2)
        stamp(unknown())
    }
}

fun Dock.store(crate: Crate) {}

fun unload(dock: Dock, crate: Crate) {
    dock.store(crate)
}

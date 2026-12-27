package shop.app

interface Handler {
    fun handle(): Int
}

class FastHandler : Handler {
    override fun handle(): Int = 1
}

class SlowHandler : Handler {
    override fun handle(): Int = 2
}

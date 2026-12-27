package shop.app

fun dispatch(urgent: Boolean): Int {
    // The value is a `Handler`, whichever branch made it.
    val handler = if (urgent) FastHandler() else SlowHandler()
    return handler.handle()
}

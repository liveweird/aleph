package shop.marked.kt

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import shop.marked.kt.held.Broken
import shop.marked.kt.held.Held
import shop.marked.kt.held.Held.RENAMED as OTHERWISE
import shop.marked.kt.held.Twice

// The marker stands in constants that the paths of endpoints name, and in some that none does. No name
// holds it.
@RestController
class Marked {
    @GetMapping(Held.HOOK)
    fun hooked() = Unit

    @GetMapping(Held.PATTERNED)
    fun patterned() = Unit

    @GetMapping(Held.PLACED)
    fun placed() = Unit

    @GetMapping(OWN_PLACED)
    fun own() = Unit

    @GetMapping(Held.LATE)
    fun late() = Unit

    @GetMapping(OWN_LATE)
    fun ownLate() = Unit

    @GetMapping(OTHERWISE)
    fun renamed() = Unit

    @GetMapping(Held.TEMPLATE)
    fun template() = Unit

    @GetMapping("${Held.SECRET}/t")
    fun written() = Unit

    @GetMapping(Twice.PATH)
    fun twice() = Unit

    @GetMapping(Held.LONG)
    fun tooLong() = Unit

    @GetMapping(Broken.PATH)
    fun broken() = Unit

    @GetMapping(value = [Held.SHOWN], produces = [Held.MEDIA], params = [Held.PARAM], headers = [Held.HEADER])
    fun produced() = Unit

    @GetMapping(shop.marked.held.Held.LATE)
    fun javas() = Unit

    @GetMapping(shop.marked.held.Held.CHAIN)
    fun chain() = Unit

    companion object {
        const val OWN_PLACED = "\${api.base:CANARY-own-default}/own"
        const val OWN_UNUSED = "/CANARY-own-unused"
        val OWN_LATE = "/CANARY-own-late"
    }
}

@jakarta.ws.rs.Path(Held.PLACED)
class MarkedResource {
    @jakarta.ws.rs.GET
    fun get() = Unit
}

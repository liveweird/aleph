package shop.web

import org.springframework.web.bind.annotation.GetMapping
import shop.paths.Paths

const val ROOT = "/root"
const val SHORT = "$ROOT/short"
const val BRACED = "/a${ROOT}b"
const val QUALIFIED = "${Paths.API}/q/${shop.paths.Paths.API}"
const val RAW = """$ROOT/raw\n${Paths.API}$ {"""
const val ESCAPED = "\$ROOT/$ROOT\n"
const val MANY = $$"$${ROOT}/$y"
const val CHOSEN = "/c/$ROOT${'$'}{x}"
const val CALLED = "${shout()}/called"
const val SAFE = "${ROOT?.length}/safe"
const val ADDED = "$ROOT/added" + "/$ROOT"

// Every form of a literal that names are put into.
class Forms {
    @GetMapping(SHORT, BRACED, QUALIFIED)
    fun one() = Unit

    @GetMapping(RAW, ESCAPED, MANY)
    fun two() = Unit

    @GetMapping(CHOSEN, CALLED, SAFE, ADDED)
    fun three() = Unit

    @GetMapping("${ROOT}/x", "$this/y")
    fun four() = Unit
}

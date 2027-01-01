package shop.web

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping as Post
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import shop.paths.Paths
import shop.routes.BASE
import shop.routes.LOWER
import shop.routes.Links
import shop.routes.PLAIN
import shop.routes.PUT
import shop.routes.Routes
import shop.routes.Routes.ORDERS as SALES
import shop.routes.TEMPLATE

const val ROOT = "/root"

// The paths of endpoints that constants give.
@RestController
@RequestMapping(ROOT)
class Stock {
    @GetMapping(ITEMS)
    fun items() = Unit

    @GetMapping("/plain")
    fun plain() = Unit

    @GetMapping(BASE)
    fun base() = Unit

    @GetMapping(Routes.ORDERS)
    fun orders() = Unit

    @GetMapping(Links.SELF)
    fun self() = Unit

    @GetMapping(PUT)
    fun put() = Unit

    @GetMapping(path = [Paths.API, ITEMS + "/x"])
    fun both() = Unit

    @Post(BASE)
    fun posted() = Unit

    @GetMapping(SALES)
    fun renamed() = Unit

    @GetMapping(PLAIN)
    fun loose() = Unit

    @GetMapping(Routes.LOOSE)
    fun held() = Unit

    @GetMapping(LOWER)
    fun lower() = Unit

    @GetMapping(TEMPLATE)
    fun template() = Unit

    @GetMapping("$ROOT/written")
    fun written() = Unit

    companion object {
        const val ITEMS = "/items"
    }
}

@RestController
@RequestMapping(Depot.HOME)
class Depot {
    @GetMapping(HOME)
    fun home() = Unit

    companion object {
        const val HOME = "/depot"
    }
}

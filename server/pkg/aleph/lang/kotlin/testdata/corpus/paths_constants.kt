package shop.web

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

const val ROOT = "/root"

// The paths of endpoints that constants give.
@RestController
@RequestMapping(ROOT)
class Stock {
    @GetMapping(ITEMS)
    fun items() = Unit

    @GetMapping("/plain")
    fun plain() = Unit

    companion object {
        const val ITEMS = "/items"
    }
}

package shop.web;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import shop.routes.Links;
import shop.routes.Routes;
import shop.routes.RoutesKt;

// Paths that constants of Kotlin give.
@RestController
class Shelf {
    @GetMapping(Routes.ORDERS)
    void orders() {}

    @GetMapping(RoutesKt.BASE)
    void base() {}

    @GetMapping(Links.SELF)
    void self() {}

    @GetMapping(RoutesKt.MIXED)
    void mixed() {}

    @GetMapping(Routes.LOOSE)
    void held() {}
}

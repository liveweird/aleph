package shop.steps;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// Paths that constants of other files give, one through another.
@RestController
class Steps {
    @GetMapping(One.THREE)
    void three() {}

    @GetMapping(One.FOUR)
    void four() {}
}

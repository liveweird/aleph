package shop.steps;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class Circle {
    @GetMapping(One.ROUND)
    void round() {}
}

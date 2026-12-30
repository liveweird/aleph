package shop;

import org.acme.web.*;
import org.acme.web.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class Unsure {
    @GetMapping("/unsure")
    void unsure() {
    }
}

@RestController
class Own {
    @PutMapping("/own")
    void own() {
    }

    @interface PutMapping {
        String value();
    }
}

@RestController
class Another {
    @PostMapping("/another")
    void another() {
    }
}

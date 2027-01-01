package shop;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/orders")
class Orders {
    static final String PATH = "/CANARY?constant";

    @GetMapping
    String all() {
        return "";
    }

    @Deprecated
    @GetMapping(value = "/{id:[0-9]+}", produces = "CANARY/type")
    String one(@PathVariable String id) {
        return id;
    }

    @PostMapping({"", "/bulk"})
    void add() {
    }

    @RequestMapping(path = "/any")
    void any() {
    }

    @RequestMapping(path = "/two", method = {RequestMethod.PUT, RequestMethod.PATCH})
    void two() {
    }

    @DeleteMapping(PATH)
    void constant() {
    }

    @GetMapping("${orders.path:/CANARY-default}/x")
    void configured() {
    }

    @GetMapping("https://user:CANARY@host/x")
    void address() {
    }

    void none() {
    }
}

@Controller
@RequestMapping(value = {"a", "/b/"}, method = RequestMethod.GET)
class Pages {
    @RequestMapping("home")
    String home() {
        return "home";
    }

    @GetMapping("first")
    @PostMapping("second")
    void first() {
    }

    static class Inner {
        @GetMapping("/inner")
        void inner() {
        }
    }
}

@RestController
abstract class Base {
    @GetMapping("/base")
    void base() {
    }
}

interface Remote {
    @GetMapping("/remote")
    void remote();
}

class Plain {
    @GetMapping("/plain")
    void plain() {
    }
}

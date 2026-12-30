package shop;

import org.springframework.web.bind.annotation.*;

@RequestMapping("/api")
abstract class Above {
}

@RestController
class Below extends Above {
    @GetMapping("/orders")
    void orders() {
    }
}

@RestController
class Beside implements Runnable {
    @GetMapping("/beside")
    public void run() {
    }
}

@RestController
@RequestMapping("/own/*")
class Own extends Above {
    @GetMapping("/orders")
    void orders() {
    }

    @GetMapping
    void all() {
    }
}

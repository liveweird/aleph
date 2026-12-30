// The packages of a web application imported whole.
package shop.wild;

import org.springframework.beans.factory.annotation.*;
import org.springframework.context.annotation.*;
import org.springframework.http.*;
import org.springframework.stereotype.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/orders")
class OrderPages {
    @Autowired
    OrderStore store;

    @Value("${orders.limit}")
    int limit;

    @GetMapping("/{id}")
    ResponseEntity<Object> one(@PathVariable Long id, @RequestParam(required = false) String view) {
        if (id == null) {
            return new ResponseEntity<>(HttpStatus.NOT_FOUND);
        }
        return ResponseEntity.ok(store.find(id));
    }

    // Not in the first version of the package that is read.
    @ExceptionHandler(IllegalStateException.class)
    ProblemDetail failed() {
        return null;
    }
}

@Configuration
class Wiring {
    @Bean
    @Primary
    @Scope("prototype")
    OrderStore store() {
        return new OrderStore();
    }
}

@Service
class Ordering {}

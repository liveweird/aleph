package shop.marked;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import shop.marked.held.Broken;
import shop.marked.held.Held;
import shop.marked.held.Twice;

// The marker stands in constants that the paths of endpoints name, and in some that none does. No name
// holds it.
@RestController
class Marked {
    static final String OWN_PLACED = "${api.base:CANARY-own-default}/own";
    static final String OWN_UNUSED = "/CANARY-own-unused";

    @GetMapping(Held.HOOK)
    void hooked() {}

    @GetMapping(Held.PATTERNED)
    void patterned() {}

    @GetMapping(Held.PLACED)
    void placed() {}

    @GetMapping(OWN_PLACED)
    void own() {}

    @GetMapping(Held.LATE)
    void late() {}

    @GetMapping(Twice.PATH)
    void twice() {}

    @GetMapping(Held.LONG)
    void tooLong() {}

    @GetMapping(Broken.PATH)
    void broken() {}

    @GetMapping(value = Held.SHOWN, produces = Held.MEDIA, params = Held.PARAM, headers = Held.HEADER)
    void produced() {}
}

@jakarta.ws.rs.Path(Held.PLACED)
class MarkedResource {
    @jakarta.ws.rs.GET
    void get() {}
}

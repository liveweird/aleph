package shop.web;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;
import shop.chain.Chain;
import shop.paths.Paths;
import shop.paths.wild.*;
import static shop.paths.Paths.ORDERS;

// The paths of endpoints that constants give: of this file, and of the files beside it.
@RestController
@RequestMapping(Paths.API)
class OrderController extends Base {
    static final String OWN = "/own";
    static final String JOINED = OWN + "/{id}";
    static String LATE = "/late";

    @GetMapping(OWN)
    void own() {}

    @GetMapping(JOINED)
    void joined() {}

    @GetMapping(ORDERS)
    void imported() {}

    @GetMapping(Wild.STOCK)
    void wildcard() {}

    @GetMapping(Near.ITEMS)
    void samePackage() {}

    @GetMapping(ABOVE)
    void above() {}

    @GetMapping(Paths.API + "/count")
    void put() {}

    @GetMapping(Chain.NEAR)
    void through() {}

    @GetMapping(Chain.FIRST)
    void chained() {}

    @GetMapping(LATE)
    void late() {}

    @PostMapping(value = {OWN, Missing.PATH})
    void half() {}

    @RequestMapping(method = RequestMethod.GET, path = OWN, produces = Media.JSON)
    void produced() {}

    @GetMapping("/plain")
    void plain() {}
}

class Outer {
    static final String AROUND = "/around";

    @RestController
    static class Inner {
        @GetMapping(AROUND)
        void around() {}
    }
}

@Path(Paths.API)
class StockResource {
    @GET
    @Path(ORDERS)
    void stock() {}
}

@Entity
@Table(name = "orders")
class Stored {
    @Id
    Long id;
}

interface StoredRepository extends JpaRepository<Stored, Long> {}

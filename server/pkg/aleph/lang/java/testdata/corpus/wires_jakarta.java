package shop;

import io.quarkus.arc.DefaultBean;
import io.smallrye.config.ConfigMapping;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.context.Dependent;
import jakarta.enterprise.inject.Instance;
import jakarta.enterprise.inject.Produces;
import jakarta.inject.Inject;
import jakarta.inject.Named;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.rest.client.inject.RegisterRestClient;
import org.eclipse.microprofile.rest.client.inject.RestClient;

@ApplicationScoped
class Stock {
    @Inject
    Prices prices;
    @Inject
    @ConfigProperty(name = "app.none")
    Stock value;

    @Inject
    void init(@Named("CANARY") Clerk clerk, Instance<Prices> all) {
    }
}

@Dependent
class Prices {
    Prices(Clerk clerk) {
    }
}

interface Clerk {}

class Makes {
    @Produces
    @DefaultBean
    Clerk clerk(Prices prices) {
        return null;
    }

    @jakarta.ws.rs.Produces("text/plain")
    Prices text() {
        return null;
    }
}

@RegisterRestClient
interface Remote {}

@ConfigMapping(prefix = "CANARY")
interface Setup {}

@Path("/stock")
class StockResource {
    @Inject
    @RestClient
    Remote remote;
    @Inject
    Setup setup;

    @Inject
    StockResource(Stock stock) {
    }

    @GET
    String all() {
        return "";
    }
}

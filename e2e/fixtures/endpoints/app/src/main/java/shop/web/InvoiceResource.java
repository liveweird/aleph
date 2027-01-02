package shop.web;

import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import shop.billing.Billing;

@Path("/invoices")
public class InvoiceResource {
    private final Billing billing;

    public InvoiceResource(Billing billing) {
        this.billing = billing;
    }

    @GET
    public Object latest() {
        return billing.open(1);
    }
}

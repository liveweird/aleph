package corpus.built;

import corpus.built.Invoice.InvoiceBuilder;
import java.util.List;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Supplier;

class BuiltUse {
    void chain() {
        Invoice one = Invoice.builder().number("1").currency("USD").build();
        one.getNumber();
        InvoiceBuilder half = Invoice.builder();
        half.number("2");
        Invoice.InvoiceBuilder other = half;
        other.build().getKind();
        Range.builder().from(1).to(2).build().from();
        Amount.builder().unit("cent").build().getUnit();
        Parcel.builder(3);
        Entry.builder().key("k").build();
        Shelf.Fixed.builder().at("here").build();
        new Parcel("a", true, "b").toBuilder().build("x").builder("y").isHeld(true).build();
    }

    void refer() {
        Function<InvoiceBuilder, Invoice> done = Invoice.InvoiceBuilder::build;
        Supplier<InvoiceBuilder> start = Invoice::builder;
        BiFunction<String, String, Invoice> make = Invoice::new;
        BiFunction<String, String, Three> two = Three::new;
    }

    void create() {
        new Invoice("3", "EUR");
        new Three("a", "b");
        new Three("a", "b", "c");
        new Amount("EUR", "cent");
        new Required("1", "me");
        new Given("4");
        new Invoice("5", "EUR") {};
    }

    void open() {
        Boxed.<String>builder().item("x").build();
        Listed.builder().line("a").lines(List.of()).title("t").build();
        Kept.builder().name("n").build();
        Made.builder().name("m").build();
    }
}

class Dearer extends Invoice {
    Dearer() {
        super("6", "EUR");
    }

    void run() {
        Dearer.builder().number("7").build().getNumber();
    }
}

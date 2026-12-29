package depot.core;

/** Something kept in the depot. */
public record Item(String name, int count) {
    public Item {
        if (count < 0) throw new IllegalArgumentException(name);
    }
}

package depot.core;

/** A stock that tells how wide its label is. */
public class Crate extends Stock {
    public int fill(String name) {
        add(name);
        Label label = new Label(name);
        return label.width();
    }

    public String getMark() {
        return LabelsKt.label(new Item("crate", 1)).getText();
    }
}

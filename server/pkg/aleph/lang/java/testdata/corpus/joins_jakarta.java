package shop.joins;

import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.SecondaryTable;
import jakarta.persistence.Table;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Entity
@Table(name = "purchases")
class Purchase extends Owned {
    @ManyToOne
    private Buyer buyer;

    @ManyToOne
    @JoinColumn(name = "CANARY_parent_column")
    private Purchase parent;

    @OneToMany
    @JoinTable(name = "purchase_items", joinColumns = @JoinColumn(name = "CANARY_own"), inverseJoinColumns = @JoinColumn(name = "CANARY_other"))
    private List<Item> items;

    @OneToMany
    @JoinColumn(name = "purchase_id")
    private List<Line> lines;

    @OneToOne
    @JoinTable(name = "purchase_bill")
    private Bill bill;

    @ManyToMany
    private Set<Label> labels;

    @ManyToMany
    public Set<Gift> getGifts() {
        Set<Label> none = null;
        return null;
    }

    @OneToMany(mappedBy = "CANARY_mapped")
    private List<Review> reviews;

    @ManyToOne(targetEntity = Gift.class)
    private Object wrapped;

    @OneToOne(targetEntity = Gift.class)
    private Label labelled;

    @ManyToMany
    private Map<Depot, Item> stock;

    @OneToMany
    private Map<Shade, Line> shaded;

    @ManyToOne
    private Unmapped unmapped;

    @ManyToOne
    private Stocked stocked;

    @ManyToOne
    private String text;

    private Buyer noRelation;

    @ManyToMany
    private Crowd<Buyer, Item, Line, Bill, Label, Gift, Depot, Stocked, Purchase> crowd;
}

@Entity
@Table(name = "buyers")
class Buyer {}

@Entity
@Table(name = "items")
class Item {}

@Entity
@Table(name = "lines")
class Line {}

@Entity
@Table(name = "bills")
class Bill {}

@Entity
@Table(name = "labels")
class Label {
    @ManyToMany
    @JoinTable(name = "label_gifts")
    private Set<Gift> gifts;
}

@Entity
class Gift {}

@Entity
@Table(name = "reviews")
class Review {
    @ManyToOne
    private Purchase purchase;
}

@Entity
@Table(name = "depots")
class Depot {}

enum Shade { LIGHT }

class Unmapped {}

class Crowd<A, B, C, D, E, F, G, H, I> {}

@Entity
@Table(name = "stocked")
@SecondaryTable(name = "stocked_more")
class Stocked {}

@MappedSuperclass
class Owned {
    @ManyToOne
    private Buyer owner;
}

@Embeddable
class Delivery {
    @ManyToOne
    private Depot source;
}

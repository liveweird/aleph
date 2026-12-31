package shop.tables;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.SecondaryTable;
import jakarta.persistence.SecondaryTables;
import jakarta.persistence.Table;
import java.util.List;
import java.util.Set;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.Subselect;

@Entity
@Table(name = "orders")
class Order {
    @ManyToMany
    @JoinTable(name = "order_tags", joinColumns = @JoinColumn(name = "CANARY_join_column"))
    private Set<Tag> tags;

    @ElementCollection
    @CollectionTable(name = "order_notes")
    private List<String> notes;

    @ManyToMany
    @JoinTable
    private Set<Tag> byStrategy;

    @ElementCollection
    @CollectionTable(schema = "audit")
    private List<String> byStrategyToo;

    @Column(columnDefinition = "varchar(9) default 'CANARY-column'")
    private String status;

    @ManyToMany
    @JoinTable(name = "order_gifts", schema = "sales")
    public Set<Tag> getGifts() {
        return null;
    }
}

@Entity
class Customer {}

@Entity(name = "buyers")
class Buyer {}

@Entity(name = "")
class Seller {}

@Entity
@Table(schema = "sales", catalog = "shop")
class Invoice {}

@Entity
@Table(name = "")
class Parcel {}

@Entity
@Table(name = "`App`")
class App {}

@Entity
@Table(name = "\"group\"", schema = "[main]")
class Grouping {}

class Names {
    static final String PAYMENTS = "CANARY-constant-value";
}

@Entity
@Table(name = Names.PAYMENTS)
class Payment {}

@Entity
@Table(name = "app_" + "CANARY-concatenated")
class Refund {}

@Entity
@Table(name = """
        CANARY-block""")
class Receipt {}

@Entity
@Table(name = "CANARY no name")
class Voucher {}

@Entity(name = "CANARY?password=hunter2")
class Coupon {}

@Entity
@Table(name = "ledger", schema = Names.PAYMENTS, catalog = "CANARY catalog")
class Ledger {}

@Entity
@Table(name = "stock")
@SecondaryTable(name = "stock_detail")
@SecondaryTable(name = "stock_audit", schema = "audit")
@SecondaryTable(name = "stock")
@SecondaryTable(name = "CANARY secondary")
class Stock {}

@Entity
@Table(name = "wrapped")
@SecondaryTables({@SecondaryTable(name = "unread_secondary")})
class Wrapped {}

@MappedSuperclass
class Audited {
    @ManyToMany
    @JoinTable(name = "audit_readers")
    private Set<Tag> readers;
}

@Embeddable
class Address {
    @ElementCollection
    @CollectionTable(name = "address_lines")
    private List<String> lines;
}

@Entity
class Product extends Audited {}

@Entity
class Hero extends io.quarkus.hibernate.orm.panache.PanacheEntity {}

@Entity
@Subselect("SELECT * FROM CANARY_view")
class Summary {}

@Entity
@org.hibernate.annotations.Table(appliesTo = "tags", comment = "CANARY-comment")
@Table(name = "tags")
@SQLDelete(sql = "UPDATE CANARY_deleted SET gone = true")
class Tag {}

@javax.persistence.Entity
@javax.persistence.Table(name = "legacy")
class Legacy {}

@Table(name = "no_entity")
class Plain {
    @Column(name = "CANARY_plain")
    private String value;
}

@javax.persistence.Entity
@org.springframework.data.relational.core.mapping.Table(name = "anothers")
class Document {}

class Shelf {
    @Entity
    static class Slot {}
}

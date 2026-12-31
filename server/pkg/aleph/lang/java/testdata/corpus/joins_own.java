package shop.joins.own;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@interface ManyToOne {}

@Entity
@Table(name = "letters")
class Letter {
    @ManyToOne
    private Letter earlier;
}

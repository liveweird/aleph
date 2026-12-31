package shop.kjoins

import jakarta.persistence.Entity
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToMany
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.Table

@Entity
@Table(name = "k_purchases")
class KPurchase(
    @ManyToOne val buyer: KBuyer,
    @field:ManyToOne @field:JoinColumn(name = "seller_id") val seller: KBuyer?,
    @ManyToOne plain: KItem,
) {
    @ManyToOne
    var parent: KPurchase? = null

    @get:ManyToMany
    val onGet: Set<KItem> = setOf()

    @OneToMany
    var lines: MutableList<KLine> = mutableListOf()

    @ManyToMany
    val inferred = mutableSetOf<KLabel>()

    @OneToMany(mappedBy = "CANARY_kmapped")
    var reviews: List<KReview> = listOf()

    @ManyToOne(targetEntity = KItem::class)
    var wrapped: Any? = null

    @ManyToMany
    var stock: Map<KDepot, KItem> = mapOf()

    @ManyToOne
    var unmapped: KUnmapped? = null

    var noRelation: KItem? = null
}

@Entity
@Table(name = "k_buyers")
class KBuyer

@Entity
@Table(name = "k_items")
class KItem

@Entity
@Table(name = "k_lines")
class KLine

@Entity
@Table(name = "k_labels")
class KLabel

@Entity
@Table(name = "k_reviews")
class KReview

@Entity
@Table(name = "k_depots")
class KDepot

class KUnmapped

@javax.persistence.Entity
class KOld {
    @javax.persistence.ManyToOne
    var older: KOld? = null
}

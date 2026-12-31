package shop.ktables

import jakarta.persistence.CollectionTable
import jakarta.persistence.Column
import jakarta.persistence.ElementCollection
import jakarta.persistence.Embeddable
import jakarta.persistence.Entity
import jakarta.persistence.JoinColumn
import jakarta.persistence.JoinTable
import jakarta.persistence.ManyToMany
import jakarta.persistence.MappedSuperclass
import jakarta.persistence.SecondaryTable
import jakarta.persistence.SecondaryTables
import jakarta.persistence.Table
import org.hibernate.annotations.SQLDelete
import org.hibernate.annotations.Subselect

@Entity
@Table(name = "k_orders")
class KOrder(
    @ManyToMany
    @JoinTable(name = "k_head_tags", joinColumns = [JoinColumn(name = "CANARY_join_column")])
    val head: Set<KTag>,
    @field:ManyToMany @field:JoinTable(name = "k_field_tags") val onField: Set<KTag>,
    @get:ManyToMany @get:JoinTable(name = "k_get_tags") val onGet: Set<KTag>,
    @field:[ElementCollection CollectionTable(name = "k_listed")] val listed: List<String>,
    @ManyToMany @JoinTable(name = "k_parameter") plain: Set<KTag>,
) {
    @ElementCollection
    @CollectionTable(name = "k_notes")
    var notes: List<String> = listOf()

    @ManyToMany
    @JoinTable
    var byStrategy: Set<KTag> = setOf()

    @field:Column(columnDefinition = "varchar(9) default 'CANARY-column'")
    var status: String = ""
}

@Entity
data class KCustomer(val id: Long)

@Entity(name = "k_buyers")
class KBuyer

@Entity
@Table(schema = "sales")
class KInvoice

@Entity
@Table(name = "`KApp`")
class KApp

@Entity
@Table(name = """k_raw""")
class KRaw

object KNames {
    const val PAYMENTS = "CANARY-constant-value"
}

@Entity
@Table(name = KNames.PAYMENTS)
class KPayment

@Entity
@Table(name = "a_" + "CANARY-concatenated")
class KRefund

@Entity
@Table(name = "CANARY$suffix")
class KTemplate

@Entity
@Table(name = """
    CANARY-block
""")
class KReceipt

@Entity
@Table(name = "CANARY no name")
class KVoucher

@Entity
@Table(name = "k_stock")
@SecondaryTable(name = "k_detail")
@SecondaryTable(name = "k_audit", schema = KNames.PAYMENTS)
class KStock

@Entity
@Table(name = "k_wrapped")
@SecondaryTables(SecondaryTable(name = "unread_secondary"))
class KWrapped

@MappedSuperclass
abstract class KAudited {
    @ManyToMany
    @JoinTable(name = "k_readers")
    var readers: Set<KTag> = setOf()
}

@Embeddable
class KAddress {
    @ElementCollection
    @CollectionTable(name = "k_lines")
    var lines: List<String> = listOf()
}

@Entity
class KProduct : KAudited()

@Entity
@Subselect("SELECT * FROM CANARY_view")
class KSummary

@Entity
@SQLDelete(sql = "UPDATE CANARY_deleted SET gone = true")
@Table(name = "k_tags")
open class KTag

@Entity
class KSpecialTag : KTag()

@Entity
@Table(name = "k_own_tags")
class KOwnTag : KTag()

@Entity
class KScooter : shop.fleet.Vehicle()

@javax.persistence.Entity
@javax.persistence.Table(name = "k_legacy")
class KLegacy

@Table(name = "no_entity")
class KPlain

class KShelf {
    @Entity
    class KSlot
}

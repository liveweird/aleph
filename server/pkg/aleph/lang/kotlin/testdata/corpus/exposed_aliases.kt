package shop.data.aliases

import org.jetbrains.exposed.v1.core.*
import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.r2dbc.*
import shop.data.aliases.tables.BlueprintService
import shop.data.aliases.tables.EntityService.Entities as E
import shop.data.aliases.tables.Owners

private typealias BlueprintRows = BlueprintService.Blueprints
private typealias Again = BlueprintRows
private typealias Round = Trip
private typealias Trip = Round
private typealias NotATable = BlueprintService
private typealias Shadowed = Owners
private typealias Generic<T> = Owners
private typealias Listed = List<Owners>
private typealias Build = () -> Unit
private typealias Renamed = E

// A declaration of the second name writes no row.
private val kept: BlueprintRows? = null

class Sync {
    fun read() {
        BlueprintRows.select(BlueprintRows.sourceUrl).where { BlueprintRows.id eq 1u }
    }

    fun readAll() {
        BlueprintRows.selectAll()
    }

    fun create() {
        BlueprintRows.insert { it[sourceUrl] = "CANARY_url" }
    }

    fun change(id: UInt) {
        BlueprintRows.update({ BlueprintRows.id eq id }) { it[sourceUrl] = "CANARY_new" }
    }

    fun drop(id: UInt) {
        BlueprintRows.deleteWhere { BlueprintRows.id eq id }
    }

    fun split() {
        BlueprintRows
            .select(BlueprintRows.id)
            .where { BlueprintRows.id eq 1u }
    }

    fun twice() {
        Again.selectAll()
    }

    fun calledOn() {
        BlueprintRows.innerJoin(Owners).selectAll()
    }

    fun writtenFirst() {
        Owners.leftJoin(BlueprintRows).selectAll()
    }

    fun removed() {
        Owners.innerJoin(BlueprintRows).delete(BlueprintRows) { Owners.id eq 1u }
    }

    fun changed() {
        Owners.join(Again, JoinType.INNER).update { }
    }

    fun held() {
        val rows = BlueprintRows
        rows.selectAll()
    }

    fun imported() {
        E.selectAll()
        E.insert { }
    }

    fun renamed() {
        Renamed.deleteAll()
    }

    fun shared() {
        SharedRows.selectAll()
        SharedAgain.insert { }
    }

    fun sharedJoin() {
        Owners.innerJoin(SharedRows).selectAll()
    }

    // Exposed's own alias is another thing, and is not followed.
    fun ofExposed() {
        val other = BlueprintRows.alias("CANARY_alias")
        other.selectAll()
    }

    // What names no table.
    fun circle() {
        Round.selectAll()
    }

    fun service() {
        NotATable.selectAll()
    }

    fun generic() {
        Generic.selectAll()
        Listed.selectAll()
        Build.selectAll()
    }

    // What stands in the way of the second name comes first.
    fun local() {
        object Shadowed : UIntIdTable("alias_shadow")
        Shadowed.selectAll()
    }

    fun passed(Shadowed: UIntIdTable) {
        Shadowed.selectAll()
    }

    fun unshadowed() {
        Shadowed.selectAll()
    }
}

object Links : UIntIdTable("alias_links") {
    val blueprint = reference("blueprint_id", BlueprintRows)
    val column = reference("blueprint_column", Again.id)
    val url = varchar("url", 200).references(BlueprintRows.sourceUrl)
    val shared = optReference("shared_id", SharedAgain)
}

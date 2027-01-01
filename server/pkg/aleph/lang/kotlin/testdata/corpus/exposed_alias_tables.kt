package shop.data.aliases.tables

import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable

private const val HIDDEN = "CANARY_alias_table"

class BlueprintService {
    object Blueprints : UIntIdTable("alias_blueprints") {
        val sourceUrl = varchar("source_url", 200)
    }
}

class EntityService {
    object Entities : UIntIdTable("alias_entities")
}

object Owners : UIntIdTable("alias_owners")

// Its name is not read, so it has no table.
object Nameless : UIntIdTable(HIDDEN)

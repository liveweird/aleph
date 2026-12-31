package shop.data

import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.core.Table as ExposedTable
import org.jetbrains.exposed.v1.core.dao.id.CompositeIdTable
import org.jetbrains.exposed.v1.core.dao.id.IdTable
import org.jetbrains.exposed.v1.core.dao.id.IntIdTable
import org.jetbrains.exposed.v1.core.dao.id.LongIdTable
import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.core.dao.id.ULongIdTable
import org.jetbrains.exposed.v1.core.dao.id.UuidTable
import org.jetbrains.exposed.v1.core.dao.id.java.UUIDTable

const val PREFIX = "CANARY_prefix"
const val NAMED = "CANARY_constant"

object Plain : Table("plain")
object Identified : IdTable<String>("identified")
object Numbered : IntIdTable("numbered", "CANARY_column")
object Unsigned : UIntIdTable(name = "unsigned")
object Longer : LongIdTable("metrics.item_stage")
object UnsignedLonger : ULongIdTable("base.metrics.longer")
object Composite : CompositeIdTable("composite")
object Uuids : UuidTable("uuids")
object JavaUuids : UUIDTable("java_uuids")
object Renamed : ExposedTable("renamed")
object Written : org.jetbrains.exposed.v1.core.Table("written")
object Quoted : Table("\"Order\"")
object TopTable : IntIdTable()
object Reordered : IntIdTable(columnName = "key", name = "reordered")
object Keyed : IntIdTable(columnName = "key")

class UserService {
    object Users : UIntIdTable()

    object OrderTable : IntIdTable("")

    object Inner {
        object Deep : Table()

        object DeepTable : Table()
    }

    companion object {
        object Nested : Table()
    }
}

// Names that are not read.
object Constant : Table(NAMED)
object Template : Table("${PREFIX}_table")
object NoName : Table("CANARY secret")
object FourParts : Table("a.b.c.d")
object EmptyPart : Table("a..b")

// What is no table of a name of its own.
class AsClass : Table("as_class")

val anonymous = object : Table("CANARY_anonymous") {}
val aliased = Plain.alias("CANARY_alias")

object Unrelated : Client("CANARY_url", "CANARY-secret")

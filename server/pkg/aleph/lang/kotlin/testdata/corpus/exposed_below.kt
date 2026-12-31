package shop.data.below

import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import shop.data.base.Changed
import shop.data.base.EventLogTable
import shop.data.base.Fixed
import shop.data.base.LayoutTable
import shop.data.base.LongIdTable
import shop.data.base.Marker
import shop.data.base.Middle
import shop.data.base.Second
import shop.data.base.Spread
import shop.data.base.TwoWays
import shop.data.base.Valued

private const val SHARED = "CANARY_shared"

object Goals : UIntIdTable("goals")

object GoalLog : EventLogTable("goal_log", "CANARY_owner_column", Goals)
object Layout : LayoutTable("layout")
object Placed : Second("CANARY_first_argument", "placed")
object Marked : Marker, LayoutTable("marked")
object Defaulted : LayoutTable("")

// The name at the place that is taken is not read.
object ByName : LayoutTable(label = "CANARY_by_name")
object Templated : LayoutTable("CANARY_${SHARED}")
object ByConstant : LayoutTable(SHARED)
object Garbled : LayoutTable("CANARY garbled")
object Omitted : Second("CANARY_omitted")

// No class right above takes a name, so there is no table.
object InBetween : Middle("CANARY_between")
object Altered : Changed("CANARY_changed")
object Pinned : Fixed()
object Overloaded : TwoWays("CANARY_overloaded")
object Spreading : Spread("CANARY_spread", name = "spread")
object Valuing : Valued("CANARY_value", "valued")

// The repository's own class, whatever its name says.
object OwnLongId : LongIdTable("CANARY_own")

package shop.data.base

import org.jetbrains.exposed.v1.core.dao.id.IdTable
import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable

interface Marker

abstract class EventLogTable(name: String, ownerColumn: String, ownerTable: IdTable<UInt>) : UIntIdTable(name) {
    val ownerId = reference(ownerColumn, ownerTable)
}

open class LayoutTable(val label: String) : UIntIdTable(name = label)

abstract class Second(first: String, name: String = "") : UIntIdTable(name)

// A class between says nothing of which of its arguments is the name.
abstract class Middle(name: String) : LayoutTable(name)

// These hand on no parameter as the name.
abstract class Changed(name: String) : UIntIdTable("log_$name")

abstract class Fixed : UIntIdTable("fixed")

abstract class TwoWays(name: String) : UIntIdTable(name) {
    constructor(first: String, second: String) : this(second)
}

abstract class Spread(vararg parts: String, name: String) : UIntIdTable(name)

abstract class Valued(value: String, name: String) : UIntIdTable(name)

// A class of the repository with the name of one of Exposed's types.
abstract class LongIdTable(name: String) : UIntIdTable(name)

object SameFile : LayoutTable("same_file")

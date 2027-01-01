package shop.panache.shadowed

import jakarta.persistence.Entity
import jakarta.persistence.Table

// The program's own, by the names of Panache's.
open class PanacheEntity

interface PanacheRepository<T>

interface PanacheCompanion<T> {
    fun deleteAll() = 0
}

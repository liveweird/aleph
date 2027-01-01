package shop.panache

import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import io.quarkus.hibernate.orm.panache.kotlin.PanacheEntity
import io.quarkus.hibernate.orm.panache.kotlin.PanacheRepository
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "r_items")
class KItem(var name: String, var count: Long) : PanacheEntity()

@Entity
@Table(name = "r_riders")
class KRider : PanacheEntity() {
    companion object : PanacheCompanion<KRider>
}

class KItemRepository : PanacheRepository<KItem> {
    fun clear() = run(::deleteAll)
}

// It is named as a repository is, and is none.
class KItemStore {
    fun persist(item: KItem) {}
}

class KItemReferences(private val items: KItemRepository, private val store: KItemStore) {
    fun field(all: List<KItem>) {
        all.forEach(items::persist)
    }

    fun onThis() = supply(this.items::count)

    fun sure(ids: List<Long>) {
        ids.forEach(items::deleteById)
    }

    // On the name of the entity and on a value of it.
    fun records(all: List<KItem>, item: KItem) {
        all.forEach(KItem::persist)
        run(item::persist)
        run(item::delete)
    }

    fun companions() {
        run(KRider.Companion::deleteAll)
        run(KRider.Companion::persist)
    }

    // Neither a property nor a class is a method.
    fun properties(all: List<KItem>) {
        all.map(KItem::name)
        all.map(KItem::count)
        supply(KItem::class)
        supply(KItemRepository::class.java)
    }

    fun lookalikes(all: List<KItem>) {
        all.forEach(store::persist)
    }
}

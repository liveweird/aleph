package shop.kmanaged

import jakarta.persistence.Entity
import jakarta.persistence.EntityManager
import jakarta.persistence.Table

@Entity
@Table(name = "k_books")
class KBook

class KManaged(private val em: EntityManager) {
    fun found() {
        em.find(KBook::class.java, 1L)
    }

    fun referred() {
        em.getReference(KBook::class.java, 1L)
    }

    fun saved(book: KBook) {
        em.persist(book)
    }

    fun made() {
        em.persist(KBook())
    }

    fun merged() {
        val book = KBook()
        em.merge(book)
    }

    fun removed(book: KBook?) {
        em.remove(book!!)
    }

    fun refreshed(books: List<KBook>) {
        books.forEach { em.refresh(it) }
    }

    fun untold(books: List<KBook>) {
        em.persist(books)
        em.find(KBook::class, 1L)
        em.find(entityClass = KBook::class.java, primaryKey = 1L)
    }
}

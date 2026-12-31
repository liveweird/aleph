package shop.repos

import jakarta.persistence.Entity
import jakarta.persistence.Table
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query

@Entity
@Table(name = "k_badges")
class Badge

interface BadgeRepository : JpaRepository<Badge, Long> {
    fun findByTitle(title: String): List<Badge>

    suspend fun countByTitle(title: String): Long

    fun deleteByTitle(title: String)

    @Query("select b from Badge b")
    fun findByQuery(): List<Badge>

    fun findByBody(): List<Badge> {
        return emptyList()
    }

    fun String.findByExtension(): Badge
}

interface BadgeBase<T> : JpaRepository<T, Long>

interface ThroughBadgeBase : BadgeBase<Badge> {
    fun findByTitle(title: String): List<Badge>
}

// A type parameter that is named as an entity is.
interface ShadowBadges<Badge> : JpaRepository<Badge, Long> {
    fun findByTitle(title: String): List<Badge>
}

class BadgeReader(private val through: ThroughBadgeBase, private val shadow: ShadowBadges<Badge>) {
    fun both() {
        through.findAll()
        shadow.findAll()
    }
}

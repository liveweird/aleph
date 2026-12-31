package shop.repos

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query

@Query("select b from Badge b order by b.id")
annotation class LatestBadges

interface AnnotatedBadges : JpaRepository<Badge, Long> {
    @LatestBadges
    fun findByLatest(): List<Badge>

    @Deprecated("old")
    @Suppress("unused")
    fun findByTitle(title: String): List<Badge>
}

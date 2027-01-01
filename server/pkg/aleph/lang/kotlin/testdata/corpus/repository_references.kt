package shop.repos

import jakarta.persistence.Entity
import jakarta.persistence.Table
import org.springframework.data.jpa.repository.JpaRepository

@Entity
@Table(name = "k_seats")
class Seat(var name: String, var count: Long)

interface SeatRepository : JpaRepository<Seat, Long> {
    fun clear(ids: List<Long>) {
        ids.forEach(this::deleteById)
    }

    // With nothing before it, the reference is still the repository's own.
    fun bare(seats: List<Seat>) {
        seats.forEach(::delete)
    }
}

// It is named as a repository is, and is none.
class SeatStore {
    fun save(seat: Seat) {}
}

class SeatService(private val seats: SeatRepository, private val store: SeatStore) {
    fun field(all: List<Seat>) {
        all.forEach(seats::save)
    }

    fun onThis() = supply(this.seats::count)

    fun lookalikes(all: List<Seat>) {
        all.forEach(store::save)
    }

    // Neither a property nor a class is a method.
    fun properties(all: List<Seat>) {
        all.map(Seat::name)
        all.map(Seat::count)
        supply(Seat::class)
        supply(SeatRepository::class.java)
    }
}

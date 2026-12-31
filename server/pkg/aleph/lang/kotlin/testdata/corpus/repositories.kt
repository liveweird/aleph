package shop.repos

import jakarta.persistence.Entity
import jakarta.persistence.Table
import org.springframework.data.jpa.repository.JpaRepository

@Entity
@Table(name = "k_tickets")
class Ticket

interface TicketRepository : JpaRepository<Ticket, Long> {
    fun clean() {
        this.deleteAllInBatch()
        // With nothing before it, a call of Kotlin is linked to nothing.
        deleteAll()
    }
}

class TicketService(private val tickets: TicketRepository) {
    val all = tickets.findById(1L)

    fun constructorProperty(ticket: Ticket) {
        tickets.saveAndFlush(ticket)
    }

    fun parameter(repository: TicketRepository) {
        repository.deleteById(1L)
    }

    fun onThis() {
        this.tickets.existsById(1L)
    }

    fun ofJava(apps: AppRepository) {
        apps.findAllById(listOf(1L))
    }

    // Another interface declares `save`, which may be the one meant after a check of the type.
    fun shadowed(ticket: Ticket) {
        tickets.save(ticket)
    }
}

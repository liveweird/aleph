package shop.history

import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "accounts")
class Account {
    fun balance(): Int = 2
}

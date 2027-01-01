package shop.data.aliases

import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.update
import shop.data.aliases.tables.Nameless

// An object without a table behind a second name, as one that is named directly.
private typealias Lost = Nameless

class Report {
    fun lost() {
        Lost.selectAll()
    }

    fun mark() {
        SharedRows.update { }
        SharedAgain.selectAll()
    }
}

package shop.data.texts

import java.sql.Connection
import kotlinx.coroutines.flow.toList
import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.r2dbc.R2dbcTransaction
import org.jetbrains.exposed.v1.r2dbc.transactions.TransactionManager
import org.jetbrains.exposed.v1.r2dbc.transactions.suspendTransaction
import org.testcontainers.containers.Container
import other.made

object Teams : UIntIdTable("text_teams")

object Members : UIntIdTable("text_members")

object Items : UIntIdTable("metrics.text_items")

private const val SECRET = "CANARY_plain"

private const val COUNTED = "SELECT count(*) FROM text_teams WHERE token = 'CANARY_constant'"

private val DRAINED = """
    DELETE FROM text_members
    WHERE token = 'CANARY_raw'
""".trimIndent()

@Deprecated("SELECT * FROM text_teams")
class Reports(private val schema: String) {
    // Returned by a function, and run elsewhere.
    fun activeTeams(since: String) = """
        active AS (
            SELECT t.id FROM text_teams t
            JOIN metrics.text_items i ON i.team = t.id AND i.at > '$since'
        )
    """

    fun joined(only: Boolean): String {
        val filter = if (only) "WHERE t.id IN (SELECT team FROM text_members)" else ""
        return "SELECT * FROM text_teams t " + filter + " ORDER BY t.id"
    }

    // No table can be named for certain here.
    fun unknown(name: String) = "SELECT * FROM $name WHERE id IN (SELECT id FROM text_$name)"

    fun named() = "SELECT * FROM ${schema}.text_items"

    // Sentences.
    fun told() = "Select a user from text_teams"

    fun failed() = "could not update text_teams"

    fun missing() = "SELECT * FROM text_ghosts WHERE token = 'CANARY_ghost'"

    suspend fun run(id: Long) = suspendTransaction {
        TransactionManager.current().exec("SELECT * FROM text_members WHERE id = $id AND token = 'CANARY_run'")
        TransactionManager.current().exec("UPDATE text_teams SET name = ? WHERE token = 'CANARY_args'", listOf())
        TransactionManager.current().exec("SELECT * FROM text_nowhere")
    }

    suspend fun constants() = suspendTransaction {
        TransactionManager.current().exec(COUNTED)
        TransactionManager.current().exec(DRAINED)
    }

    suspend fun local() = suspendTransaction {
        val sql = "INSERT INTO metrics.text_items (team) SELECT id FROM text_teams"
        TransactionManager.current().exec(sql)
    }

    suspend fun held() = suspendTransaction {
        val tx = TransactionManager.current()
        tx.exec("DELETE FROM metrics.text_items")
    }

    suspend fun pieces() = suspendTransaction {
        TransactionManager.current().exec("WITH ${activeTeams("x")} SELECT * FROM active JOIN text_members m ON true")
    }

    suspend fun bare() = suspendTransaction {
        exec("SELECT * FROM text_teams") { it.toList() }
    }

    suspend fun R2dbcTransaction.extended() {
        exec("DELETE FROM text_teams")
    }
}

// The framework of `java.sql` tells this one.
fun typed(connection: Connection) = connection.prepareStatement("SELECT * FROM text_teams WHERE id = ?")

// Here nothing shows whose the call is.
fun Connection.plain() = prepareStatement("SELECT * FROM text_teams WHERE id = ?")

// That framework reads no text with a value in it.
fun filled(connection: Connection, id: Long) = connection.prepareStatement("SELECT * FROM text_teams WHERE id = $id")

// Nothing shows that the `exec` of these is Exposed's.
fun contained(container: Container) = container.exec("DELETE FROM text_teams")

fun unsure() {
    val client = made()
    client.exec("SELECT * FROM text_members")
}

private const val ONLY = "SELECT id FROM text_members"

class More {
    // A block of another receiver, which may have an `exec` of its own.
    suspend fun applied(client: Client) = suspendTransaction {
        client.apply { exec("DELETE FROM text_teams") }
    }

    suspend fun looped() = suspendTransaction {
        listOf(1).forEach { exec("DELETE FROM text_teams WHERE id = $it") }
    }

    suspend fun margin() = suspendTransaction {
        exec(
            """
            |SELECT *
            |FROM text_teams
            """.trimMargin(),
        )
    }

    // Once, though it is read with the constant and without it.
    suspend fun joinedConstant() = suspendTransaction {
        exec("SELECT * FROM text_teams WHERE id IN (" + ONLY + ")")
    }

    suspend fun twice(client: Client) = suspendTransaction {
        val sql = "SELECT * FROM text_teams"
        client.exec(sql)
        exec(sql)
    }

    suspend fun changed() = suspendTransaction {
        var sql = "SELECT * FROM text_teams"
        sql += " WHERE id = 1"
        exec(sql)
    }

    suspend fun own() = suspendTransaction {
        fun exec(text: String) = text
        exec("SELECT * FROM text_teams")
    }
}

// A transaction of something else, and a function that adds to something else.
fun foreign(client: Client) {
    client.transaction { exec("DELETE FROM text_teams") }
}

fun Client.extension() {
    exec("DELETE FROM text_teams")
}

// Nothing shows whose transaction this is, nor that there is one.
suspend fun wrapped() = dbQuery { exec("DELETE FROM text_teams") }

class Taking : Client() {
    fun inherited() = exec("DELETE FROM text_teams")
}

fun inner() = "select count(id) from text_teams"

// A function that is given to no call may have anything around it.
suspend fun later() = suspendTransaction {
    val kept: Client.() -> Unit = { exec("DELETE FROM text_teams") }
    kept
}

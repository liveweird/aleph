package shop.kqueries

import jakarta.persistence.Entity
import jakarta.persistence.EntityManager
import jakarta.persistence.Table
import java.sql.Connection
import java.sql.Statement
import org.springframework.data.jpa.repository.Query
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.jdbc.core.simple.JdbcClient

@Entity
@Table(name = "k_orders")
class KOrder

@Entity(name = "KClient")
@Table(name = "k_clients")
class KCustomer

interface KOrders {
    @Query("select o from KOrder o where o.note = 'CANARY-kotlin-query'")
    fun all(): Any

    @Query(value = "select * from k_orders " + "join k_clients on true", nativeQuery = true)
    fun native(): Any

    @Query(value = "select * from k_orders", nativeQuery = FLAG)
    fun constantFlag(): Any
}

class KQueries(private val em: EntityManager, private val jdbc: JdbcTemplate, private val client: JdbcClient) {
    fun entities(table: String) {
        em.createQuery("from KClient")
        em.createQuery("from Order")
        em.createNativeQuery(
            """
                select * from k_orders where token = 'CANARY-kotlin-raw'
            """.trimIndent(),
        )
        em.createNativeQuery("delete from " + "k_clients")
        em.createNativeQuery("select * from $table")
    }

    fun templates() {
        jdbc.update("update k_orders set a = 1")
        client.sql("select * from k_missing").query()
    }

    fun connections(connection: Connection) {
        connection.prepareStatement("insert into k_orders values (?)")
    }

    fun statements(statement: Statement) {
        statement.executeQuery("select * from k_orders")
    }
}

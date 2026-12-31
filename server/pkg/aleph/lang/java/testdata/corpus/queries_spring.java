package shop.queries.use;

import org.springframework.data.jpa.repository.Query;
import org.springframework.jdbc.core.JdbcOperations;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcOperations;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;

interface OrderRepository {
    @Query("select o from Order o where o.note = 'CANARY-in-query'")
    Object byNote();

    @Query(value = "select * from orders o "
        + "join order_lines l on l.order_id = o.id", nativeQuery = true)
    Object withLines();

    @Query(nativeQuery = false, value = "update Client c set c.name = :name")
    void rename(String name);

    @Query(value = """
            select * from coverage_state
            """, nativeQuery = true)
    Object unmapped();

    @Query(value = "select * from orders", nativeQuery = Flags.NATIVE)
    Object constantFlag();

    @Query(Queries.ALL)
    Object constant();

    @Query(name = "Order.counted", countQuery = "select count(*) from orders")
    Object counted();
}

class Templates {
    JdbcTemplate template;
    JdbcOperations operations;
    NamedParameterJdbcTemplate named;
    NamedParameterJdbcOperations namedOperations;
    JdbcClient client;

    void read() {
        template.query("select * from orders", null);
        template.queryForObject("select count(*) from invoice", Long.class);
        operations.queryForList("select * from order_lines");
        named.queryForMap("select * from sales.clients where id = :id", null);
        namedOperations.queryForStream("select * from stock", null, null);
        client.sql("select * from animals").query().listOfRows();
    }

    void write() {
        template.update("insert into orders (id) values (?)", 1);
        template.batchUpdate("delete from order_lines where id = ?", null);
        template.execute("truncate table staging_orders");
    }
}

// As above: the name may be one that the class takes over, and the link leads no further than the class.
class OwnDao extends JdbcTemplate {
    void load() {
        query("select * from stock", null);
    }
}

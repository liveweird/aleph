package shop.queries.use;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;

class Plain {
    void prepare(Connection connection) throws SQLException {
        connection.prepareStatement("select * from orders where id = ?");
        connection.prepareStatement("update stock set n = n - 1");
        connection.prepareCall("{call refresh(?)}");
    }

    void run(Statement statement) throws SQLException {
        statement.execute("delete from order_lines");
        statement.executeQuery("select * from coverage_state where token = 'CANARY-in-statement'");
        statement.executeUpdate("insert into stock (id) select id from orders");
        statement.executeLargeUpdate("merge into stock s using incoming i on s.id = i.id when matched then update set n = 1");
        statement.addBatch("update animals set n = 1");
        statement.executeBatch();
    }

    void chained(Connection connection) throws SQLException {
        connection.createStatement().executeQuery("select * from animals");
    }

    void exposed(Statement statement) throws SQLException {
        statement.executeQuery("select * from ledger");
    }
}

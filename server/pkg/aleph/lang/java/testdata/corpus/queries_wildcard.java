package shop.queries.unsure;

import java.sql.*;

class Wildcard {
    void run(Connection connection, Statement statement) throws SQLException {
        connection.prepareStatement("select * from orders");
        statement.execute("delete from stock");
    }
}

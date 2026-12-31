package shop.queries.own;

@interface Query {
    String value();
}

interface Connection {
    void prepareStatement(String text);
}

class JdbcTemplate {
    void update(String text) {
    }
}

interface OwnRepository {
    @Query("select * from orders")
    Object all();
}

class OwnCalls {
    void run(Connection connection, JdbcTemplate template) {
        connection.prepareStatement("select * from orders");
        template.update("delete from orders");
    }
}

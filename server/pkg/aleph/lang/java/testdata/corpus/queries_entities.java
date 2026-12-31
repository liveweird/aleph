package shop.queries;

import jakarta.persistence.Entity;
import jakarta.persistence.SecondaryTable;
import jakarta.persistence.Table;

@Entity
@Table(name = "orders")
class Order {
}

@Entity(name = "Client")
@Table(name = "clients", schema = "sales")
class Customer {
}

@Entity
class Invoice {
}

@Entity(name = Names.PARCEL)
@Table(name = "parcels")
class Parcel {
}

@Entity
@Table(name = "animals")
class Animal {
}

@Entity
class Dog extends Animal {
}

@Entity
@Table(name = "order_lines")
class OrderLine {
}

@Entity
@Table(name = "stock")
@SecondaryTable(name = "stock_detail")
class Stock {
}

@Entity
@Table(name = "server_config")
class ServerConfig {
}

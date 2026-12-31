package shop.repos;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "apps")
class App {
}

@Entity
@Table(name = "namespaces")
class Namespace {
}

@Entity
@Table(name = "releases")
class Release {
}

@Entity
@Table(name = "audits")
class Audit {
}

@Entity
@Table(name = "items")
class Item {
}

@Entity
@Table(name = "animals")
class Animal {
}

// It is kept in the table of the class above it, and has none of its own.
@Entity
class Dog extends Animal {
}

// Nothing maps this one.
class Note {
}

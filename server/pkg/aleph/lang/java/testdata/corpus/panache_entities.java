package shop.panache;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "heroes")
class Hero {
}

@Entity
@Table(name = "villains")
class Villain {
}

@Entity
@Table(name = "fights")
class Fight {
}

@Entity
@Table(name = "narrations")
class Narration {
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

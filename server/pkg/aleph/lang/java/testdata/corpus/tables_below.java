package shop.fleet;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
class Car extends Vehicle {}

@Entity
@Table
class Bike extends Vehicle {}

@Entity
@Table(name = "trucks")
class Truck extends Vehicle {}

@Entity
class Racer extends Car {}

@Entity
class Van extends Depot {}

@Entity
class Drill extends Machine {}

@Entity
class Sure extends shop.unsure.Maybe {}

@Entity
class Alone extends Helper {}

class Helper {}

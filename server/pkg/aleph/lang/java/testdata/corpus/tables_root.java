package shop.fleet;

import jakarta.persistence.Entity;
import jakarta.persistence.SecondaryTable;
import jakarta.persistence.Table;

@Entity
@Table(name = "vehicles")
public abstract class Vehicle {}

class Depot extends Vehicle {}

@Entity
@Table(name = Depot.NAME)
class Machine {}

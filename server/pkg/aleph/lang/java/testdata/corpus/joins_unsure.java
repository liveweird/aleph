package shop.joins.unsure;

import jakarta.persistence.*;

@Entity
@Table(name = "parcels")
class Parcel {}

@Entity
@Table(name = "posts")
class Post extends org.acme.Base {
    @ManyToOne
    private Parcel parcel;
}

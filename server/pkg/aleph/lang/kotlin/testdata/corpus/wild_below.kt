// A class that takes over a type from outside also takes over the classes nested in it, which come
// before what a file imports whole and before what it declares at its top.
package shop.wildkt.below

import jakarta.persistence.*
import jakarta.ws.rs.core.Response

class Marker

@Entity
abstract class Below : Response() {
    @Column
    var marker: Marker? = null
    var manager: EntityManager? = null
}

@Entity
class Apart {
    @Column
    var marker: Marker? = null
}

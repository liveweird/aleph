// Kotlin that imports whole the packages that Java does.
package shop.wildkt

import jakarta.persistence.*
import jakarta.validation.constraints.*
import org.junit.jupiter.api.*

@Entity
class Purchase {
    @Id
    var id: Long = 0

    @Column
    @NotNull
    var name: String = ""

    @Timeout(1)
    fun slow() {}

    @EnumeratedValue
    var code: Int = 0
}

// What the package of the file declares is taken before what is imported whole.
package shop.own;

import jakarta.persistence.*;
import lombok.*;

@Entity
class Kept {
    @Id
    @Column
    @Getter
    Table table;
}

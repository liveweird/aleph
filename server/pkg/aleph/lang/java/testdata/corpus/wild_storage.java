// Two packages of frameworks imported whole, beside the JDK's.
package shop.wild;

import jakarta.persistence.*;
import lombok.*;
import java.time.*;
import java.util.*;

@Entity
@Table(name = "orders", indexes = @Index(columnList = "id"))
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
class Purchase {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Instant placed;

    @Enumerated(EnumType.STRING)
    private DayOfWeek day;

    @Builder.Default
    @OneToMany(cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<Purchase> parts = new ArrayList<>();

    // Only the newest version of the persistence package has it.
    @EnumeratedValue
    private int code;
}

// Every name of a type here is one that two of the imports declare: javac refuses each.
package shop.refused;

import jakarta.transaction.*;
import jakarta.enterprise.inject.*;
import jakarta.persistence.*;
import jakarta.persistence.criteria.*;
import jakarta.ws.rs.*;
import java.util.function.*;
import lombok.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.transaction.annotation.*;

class Refused {
    @Produces
    @Value("x")
    @Timeout(1)
    // The second to declare it is past the imports that are offered as candidates.
    @Transactional
    // One of the two that declare it has it in its newer versions only.
    @Order(1)
    Object twice(Predicate<String> wanted) {
        return wanted;
    }
}

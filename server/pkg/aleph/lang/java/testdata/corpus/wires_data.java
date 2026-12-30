package shop;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Component;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

interface Orders extends CrudRepository<String, Long> {}

interface NoRepository extends Comparable<String> {}

@ConfigurationProperties("CANARY")
class Limits {}

@Component
@RequiredArgsConstructor
class Made {
    private final Orders orders;
    private final Limits limits;
    private NoRepository other;
}

@Component
@RequiredArgsConstructor
class Kept {
    private final NoRepository none;
    private final Limits set = new Limits();
}

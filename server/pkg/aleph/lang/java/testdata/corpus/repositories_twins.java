package shop.repos.other;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import org.springframework.data.jpa.repository.JpaRepository;

@Entity
@Table(name = "other_apps")
class App {
}

interface OtherAppRepository extends JpaRepository<App, Long> {
}

class OtherAppService {
    void use(OtherAppRepository apps) {
        apps.findAll();
    }
}

package shop.repos;

import org.springframework.data.jpa.repository.JpaRepository;

// No annotation stands anywhere in this file.
interface BareRepository extends JpaRepository<Release, Long> {
}

class BareService {
    void bare(BareRepository releases) {
        releases.findAll();
    }
}

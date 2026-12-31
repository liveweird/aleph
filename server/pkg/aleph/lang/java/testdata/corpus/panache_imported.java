package shop.panache;

import io.quarkus.hibernate.orm.panache.PanacheRepository;
import static org.example.Finder.find;

// Java takes the member that the repository inherits over the name that is imported; the platform does not
// know the member of a type from outside, and takes the import.
class ImportedSagas implements PanacheRepository<Saga> {
    void imported() {
        find("x");
    }

    void notImported() {
        findById(1L);
    }
}

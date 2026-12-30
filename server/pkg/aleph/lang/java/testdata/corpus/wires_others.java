package shop;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Produces;
import jakarta.inject.Inject;
import jakarta.inject.Named;
import lombok.NoArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.data.repository.CrudRepository;
import org.springframework.data.repository.NoRepositoryBean;
import org.springframework.data.domain.AuditorAware;
import org.springframework.stereotype.Component;

@FeignClient(name = "CANARY", fallback = Fallback.class)
interface Client {}

@Component
class Fallback implements Client {}

interface Port {}

@Component
class Known implements Port {}

@UseCase
class Marked implements Port {}

@Component
@interface UseCase {}

interface Both {}

@Named
@ApplicationScoped
class BySeveral implements Both {}

@NoRepositoryBean
interface Base extends CrudRepository<String, Long> {}

interface Countries extends Base {}

interface Auditor extends AuditorAware<String> {}

@Component
class AuditorBean implements Auditor {}

interface Old {}

class Fields {
    @Produces
    Old old;
}

@interface Legacy {}

@Component
@NoArgsConstructor
class Unsaid {
    Unsaid(Both both) {
    }
}

class Asks {
    @Autowired
    Client client;
    @Autowired
    Port port;
    @Autowired
    Known known;
    @Autowired
    Both both;
    @Autowired
    Base base;
    @Autowired
    Auditor auditor;
    @Inject
    Old old;
    @Inject
    @Legacy
    Both narrowed;
}

package shop.repos;

import java.util.List;
import jakarta.persistence.LockModeType;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

// An annotation of the program that stands for one that gives a query.
@Query("select a from Audit a order by a.id")
@interface LatestAudits {
}

interface AnnotatedNames extends JpaRepository<Audit, Long> {
    @LatestAudits
    List<Audit> findByLatest();

    // One whose type is not told.
    @Unknown
    List<Audit> findByUnknown();

    // From outside, and none of them gives a query.
    @Override
    @Deprecated
    @SuppressWarnings("unused")
    @Transactional(readOnly = true)
    @Cacheable("audits")
    @Lock(LockModeType.READ)
    @EntityGraph(attributePaths = "actor")
    List<Audit> findAll();

    // What is written on a parameter gives no query.
    List<Audit> findByActor(@Unknown @Param("actor") String actor);

    // As many annotations as are told, so that one may be left out; and one fewer.
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    List<Audit> findByAll();

    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    @Deprecated
    List<Audit> findByMost();
}

// Two types of one full name: what is above the repository is not followed.
interface SoftDelete<T> {
}

interface SoftDelete<T> {
}

interface TwiceNames extends JpaRepository<App, Long>, SoftDelete<App> {
    List<App> findByName(String name);
}

// One that is nowhere.
interface NowhereNames extends JpaRepository<Item, Long>, Nowhere<Item> {
    List<Item> findByName(String name);
}

// Code of the program may be what the methods of a fragment run.
interface StatusFinder {
    List<App> findByStatus(String status);

    void deleteAll(int atLeast);
}

interface FragmentNames extends JpaRepository<App, Long>, StatusFinder {
    @Override
    List<App> findByStatus(String status);

    List<App> findByOwner(String owner);
}

class ProgramCaller {
    void fragment(FragmentNames names) {
        names.deleteAll();
        names.count();
    }

    void twice(TwiceNames names) {
        names.findAll();
    }
}

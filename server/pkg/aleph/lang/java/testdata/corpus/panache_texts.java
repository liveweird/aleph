package shop.panache;

import io.quarkus.panache.common.Sort;
import java.util.Map;

// The calls stand in a class of their own, each in a method of its own, so that every row says which.
class HeroTexts {
    private final HeroRepository heroes;

    void noArgument() {
        heroes.count();
    }

    // A part of a statement about the entity of the repository.
    void findFragment() {
        heroes.find("name = ?1 and secret = 'CANARY-literal'", "a");
    }

    void listOrdered() {
        heroes.list("order by name");
    }

    void streamFragment() {
        heroes.stream("name", "a");
    }

    void countFragment() {
        heroes.count("name", "a");
    }

    void listNotAStatement() {
        heroes.list("update Fight set a = 1");
        heroes.find("delete from Fight");
        heroes.stream("insert into Fight select f from Fight f");
        heroes.count("fromDate > ?1 /* CANARY-comment */", 1);
    }

    void listSorted() {
        heroes.list("name", Sort.by("name"), "a");
    }

    void listEmpty() {
        heroes.list("  ");
    }

    // A whole statement: what it names, whatever the entity of the repository is.
    void findFrom() {
        heroes.find("from Villain where name = 'CANARY-statement'");
    }

    void listSelect() {
        heroes.list("\n  SELECT f from Fight f join Narration n on n.id = f.id -- CANARY-comment");
    }

    void streamWith() {
        heroes.stream("""
            with old as (select f.id as id from Fight f where f.title = 'CANARY-block')
            select v from Villain v where v.id in (select o.id from old o)""");
    }

    void countFrom() {
        heroes.count("from Villain where token = ?1", Map.of("token", "CANARY-value"));
    }

    void countJoined() {
        heroes.count("from " + "Narration");
    }

    void unknownName() {
        heroes.list("from Ghost where password = 'CANARY-ghost'");
    }

    void refusedText() {
        heroes.list("from Villain; drop table villains -- CANARY-refused");
    }

    void noTable() {
        heroes.list("from Dog");
    }

    // `delete`: a whole statement, one that lacks `delete`, and a part of one.
    void deleteStatement() {
        heroes.delete("delete from Villain where name = 'CANARY-delete'");
    }

    void deleteFrom() {
        heroes.delete("from Fight where id in (select n.id from Narration n)");
    }

    void deleteFragment() {
        heroes.delete("name = ?1", "a");
    }

    void deleteInsert() {
        heroes.delete("insert into Villain");
        heroes.delete("with q as (select 1) delete from Fight");
    }

    void deleteBlank() {
        heroes.delete("");
    }

    void deleteEntity(Hero hero) {
        heroes.delete(hero);
    }

    // `update`: a whole statement, what starts with `from`, a part of one and nothing.
    void updateStatement() {
        heroes.update("update Villain v set v.name = 'CANARY-update'");
    }

    void updateFrom() {
        heroes.update("from Villain set name = ?1", "a");
    }

    void updateSet() {
        heroes.update("set name = ?1", "a");
    }

    void updateAssignment() {
        heroes.update("name = 'CANARY-set' where id = ?1", 1);
    }

    void updateInsert() {
        heroes.update("insert into Villain");
    }

    void updateBlank() {
        heroes.update("");
    }

    // A query that is written elsewhere.
    void named() {
        heroes.find("#Hero.byName", "a");
        heroes.list("#Hero.all");
        heroes.stream("#Hero.all");
        heroes.count("#Hero.all");
        heroes.delete("#Hero.purge");
        heroes.update("#Hero.rename");
    }

    // What is not read leaves the entity's table possible.
    static final String BY_NAME = "name = ?1";

    void constant() {
        heroes.find(BY_NAME, "a");
    }

    void built(String column) {
        heroes.list(column + " = ?1", "a");
    }

    void updateBuilt(String column) {
        heroes.update(column + " = 1");
    }

    void local() {
        String text = "from Villain where a = 'CANARY-local'";
        heroes.list(text);
    }

    void bothWays() {
        heroes.list("from Hero where a = 1");
        heroes.listAll();
    }

    void noTableOfItsOwn(DogRepository dogs) {
        dogs.list("name = ?1", "a");
        dogs.list("from Villain");
    }

    void audited(AuditedNarrations narrations) {
        narrations.list("from Fight");
    }
}

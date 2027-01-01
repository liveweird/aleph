package shop.panache;

import static shop.panache.other.Texts.REMOTE;

class HeroConstants {
    private static final String BY_NAME = "name = ?1 and secret = 'CANARY-in-constant'";
    private static final String ALL_FIGHTS = "from Fight";
    private static final String DELETE = "delete from ";
    private final HeroRepository heroes;

    void fragment() {
        heroes.find(BY_NAME, "a");
    }

    void statement() {
        heroes.list(ALL_FIGHTS);
    }

    void joined() {
        heroes.delete(DELETE + "Villain");
    }

    void elsewhere() {
        heroes.find(REMOTE);
    }
}

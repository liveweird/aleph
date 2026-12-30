// What `names_members.java` takes over from another file.
package shop.names;

public class Base {
    protected int count;
    int hidden;
    private int secret;
    public static int total;

    public void run() {
    }

    public void report(String text) {
    }

    protected void reset() {
    }

    public static void make() {
    }
}

interface Greeting {
    default String greet() {
        return "hello";
    }
}

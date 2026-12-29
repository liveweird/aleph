// Names that cannot be followed: each of them must still be there.
package shop.names;

import java.util.*;
import java.awt.*;
import org.junit.TestCase;

class Gaps extends TestCase {
    List<String> items;
    Missing missing;
    java.nio.file.Path path;

    void run(Object o) {
        assertTrue(o != null);
        helper(missing.name, unknown.field.deeper);
        o.toString();
        new Generated().build();
        Generated.of(o).size();
        Outer.Inner.call();
    }

    void broken(int a) {
        int b = a +;
        call(b;
    }
}

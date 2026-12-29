// Uses of static imports, one name at a time and on demand, and a member that shadows one.
package shop.names;

import static shop.fixed.Constants.twice;
import static shop.fixed.Constants.shadowed;
import static shop.fixed.Constants.Nested;
import static shop.fixed.Constants.*;
import static shop.fixed.Other.*;
import static java.util.Collections.emptyList;

class Uses {
    Nested nested;
    Colour colour = Colour.RED;

    void run() {
        twice(LIMIT);
        twice(label);
        FROM_ABOVE.toString();
        helper();
        shadowed();
        emptyList();
        label = "written";
    }

    int shadowed() {
        return twice(shadowed());
    }
}

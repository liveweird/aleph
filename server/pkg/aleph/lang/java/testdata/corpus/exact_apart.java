// Types of another package: what is marked for subtypes is seen from below, and only there.
package shop.use;

import java.math.BigDecimal;
import lombok.Data;
import shop.far.exact_far.Base;

class Child extends Base {
    Child() {
        super("x");
    }

    void create() {
        new Base("x");
        new Base("x") {};
        add("x");
        only();
        super.add("x");
        Base.make("x");
        make("x");
    }

    void through(Base base, Child child, Below below) {
        base.add("x");
        child.add("x");
        below.add("x");
        child.count = 1;
        below.count = 2;
        base.size = null;
    }

    class Inside {
        void through(Child child, Base base) {
            child.add("x");
            base.add("x");
        }
    }
}

class Below extends Child {}

class Beside {
    void create() {
        new Base("x");
        new Base("x") {};
    }

    void through(Child child) {
        child.add("x");
    }
}

@Data
class Made extends Base {
    private Long id;

    Made() {
        super(null);
    }

    void run() {
        getId();
    }
}

@Data
class Written extends Base {
    private Long id;

    Written() {
        super("x");
    }

    public Long getId() {
        return id;
    }
}

class Asks {
    void ask(Made made, Written written) {
        made.getId();
        written.getId();
    }
}

enum Level {
    LOW;

    public String toString() {
        return super.toString();
    }
}

enum Task implements Runnable {
    ONE;

    public void run() {
        super.ordinal();
    }
}

record Money(BigDecimal amount) {
    Money(String amount) {
        this(new BigDecimal(amount));
    }

    Object kind() {
        return super.getClass();
    }
}

record Kept(BigDecimal amount) {
    Kept(BigDecimal amount) {
        this.amount = amount;
    }

    Kept(String amount) {
        this(new BigDecimal(amount));
    }
}

class Pays {
    void pay(BigDecimal amount) {
        new Money(amount);
        new Money("1");
        new Kept(amount);
        new Kept("1");
        new Money(amount.negate());
        new Kept(amount.negate());
    }
}

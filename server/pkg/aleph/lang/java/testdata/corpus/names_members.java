// Fields against locals and parameters, `this`, `super`, and the types around a type.
package shop.names;

class Members extends Base implements Greeting {
    private String name;
    private int count;
    private static int shared;
    private final int[] values = new int[4];

    Members(String name) {
        super();
        this.name = name;
    }

    Members() {
        this("none");
    }

    void locals(int count) {
        int shared = count;
        shared++;
        count = shared;
        this.count = count;
        Members.shared += 1;
        total = total + 1;
        hidden++;
        values[0] = shared;
        name.length();
    }

    @Override
    public void run() {
        super.run();
        super.count = 1;
        reset();
        make();
        report(name);
        Greeting.super.greet();
    }

    public void report(String text) {
        Runnable done = this::run;
    }

    class Inner {
        int count;

        void touch() {
            count = 1;
            Members.this.count = 2;
            Members.this.run();
            name = "inner";
            shared = 0;
        }
    }

    static class Nested {
        void touch(Members of) {
            shared = 1;
            of.name = "nested";
            of.count++;
            make();
        }
    }
}

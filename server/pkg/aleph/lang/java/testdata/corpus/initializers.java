package shop;

class Loaded {
    static int first;
    static int second;

    static {
        first = 1;
    }

    static {
        second = 2;
    }

    int third;

    {
        third = 3;
    }

    {
        if (third > 0) {
            third = 4;
        }
    }

    Loaded() {
        this(1);
    }

    Loaded(int seed) {
        super();
    }
}

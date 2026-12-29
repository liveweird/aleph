package shop;

enum Color {
    RED(1),
    GREEN(2) {
        private int extra;

        {
            extra = 1;
        }

        @Override
        int code() {
            return extra > 0 ? 3 : 4;
        }
    },
    @Deprecated
    BLUE(3) {
    };

    private final int code;

    Color(int code) {
        this.code = code;
    }

    int code() {
        return code;
    }
}

package shop.marked.held;

public class Held {
    public static final String HOOK = "/hook?token=CANARY-query";
    public static final String PATTERNED = "/p/{id:CANARY-pattern}";
    public static final String PLACED = "${api.base:CANARY-default}/x";
    public static final String SHOWN = "/shown";
    public static final String UNNAMED = "/CANARY-unnamed";
    public static String LATE = "/CANARY-late";
    public static final String LONG = "/CANARY-long/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    public static final String MEDIA = "/CANARY-media";
    public static final String PARAM = "/CANARY-param";
    public static final String HEADER = "/CANARY-header";
    public static final String CHAIN = "/CANARY-chain-head" + Far.END;
    public static final String CUT_HEAD = "/CANARY-cut/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    public static final String CUT = CUT_HEAD + "/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
    public static final String HIDDEN = "/CANARY-hidden";
    public static final String LOOK = "/CANARY-look";
    public static final String ACROSS = "/CANARY-across-head" + shop.marked.kt.held.Held.TEMPLATE;
}

class Other {
    public static final String SHOWN = "/CANARY-other";
    public static final String PATTERNED = "/CANARY-other-pattern";
}

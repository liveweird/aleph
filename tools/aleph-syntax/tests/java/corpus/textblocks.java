package sample;

class Texts {
    String block = """
        { "name": "%s", "quote": "\"" }
        \""" still inside
        """.formatted("x");
    String empty = "";
    String escapes = "tab\t quote\" slash\\ octal\101 \u00e9";
    char quote = '\'';
    long big = 0x7fff_ffffL + 0b1010 + 017 + 1_000_000;
    double real = 6.02e23 + .5f + 0x1.8p1;
    // "not a string"
    /* """ nor this """ */
}

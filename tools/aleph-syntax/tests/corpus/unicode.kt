package sample.żółw

/** Zażółć gęślą jaźń; 日本語のコメント. */
class Żółw(val imię: String, val `łuk i strzała`: Int = 0) {
    fun przedstaw(): String = "Żółw $imię 🐢 ${`łuk i strzała`}"

    fun `zwraca pusty napis, gdy nie ma nic`() = "Ω≈ç"

    val π = 3.14
    val obwód = "$π"
}

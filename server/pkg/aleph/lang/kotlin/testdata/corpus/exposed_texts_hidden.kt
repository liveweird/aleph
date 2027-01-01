package shop.data.texts.hidden

import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.jdbc.transactions.TransactionManager

// Plain SQL with a word in a place that is no table's, which something put into the text may hide.
object Vaults : UIntIdTable("text_vaults")

const val QUOTING = "$$"

class Hiding(private val x: Int) {
    private val tx = TransactionManager.current()

    fun dollars() = TransactionManager.current().exec("""SELECT ${'$'}${'$'} FROM CANARY_dollars ${'$'}${'$'}""")

    fun dollarText() = TransactionManager.current().exec("""SELECT ${"$"}${"$"} FROM CANARY_dollarText ${"$"}${"$"}""")

    fun values() = TransactionManager.current().exec(
        """INSERT INTO text_vaults (body) VALUES (${'$'}${'$'}
        Select your plan from CANARY_values today
        ${'$'}${'$'})""",
    )

    fun escaped() = TransactionManager.current().exec("SELECT $x, \$\$ copied from CANARY_escaped for $x today \$\$ AS y")

    fun raw() = TransactionManager.current().exec("""SELECT $$ copied from CANARY_raw for $x $$ AS y""")

    fun constant() = TransactionManager.current().exec("SELECT $QUOTING copied from CANARY_constant $QUOTING AS y")

    fun surrogate() = TransactionManager.current().exec("select a from text_vaults where id = $x /* \uD83D\uDE00 for $x: copied from CANARY_surrogate */")

    fun amount() = TransactionManager.current().exec("select a from text_vaults where id = $x /* costs \$\$amount, copied from CANARY_amount */")

    fun line() = TransactionManager.current().exec("select a from text_vaults where id = $x -- \uD83D\uDE00 copied from CANARY_line")

    fun comment() = TransactionManager.current().exec("SELECT a FROM text_vaults /* join CANARY_comment */ WHERE id = $x -- from CANARY_comment")

    fun commented() = TransactionManager.current().exec("SELECT a FROM text_vaults WHERE $x join CANARY_commented */ id = 1")

    fun second() = TransactionManager.current().exec("SELECT a FROM text_vaults; DELETE FROM CANARY_second")

    fun quoted() = TransactionManager.current().exec("SELECT a FROM \"CANARY_quoted$x\"")

    fun margin() = TransactionManager.current().exec(
        """
        |SELECT a FROM text_vaults -- from CANARY_margin
        |WHERE note = '$x from CANARY_margin'
        """.trimMargin(),
    )

    // It stands where a table does, in texts that are not seen to run.
    fun unrun() = "SELECT a FROM text_vaults JOIN CANARY_unrun ON true WHERE id = $x"

    fun other(run: Runtime) = run.exec("SELECT a FROM CANARY_other")

    // A dollar that quotes nothing.
    fun price() = TransactionManager.current().exec("SELECT a FROM text_vaults WHERE price = ${'$'}1 AND id = $x")

    fun path() = TransactionManager.current().exec("SELECT a FROM text_vaults WHERE b = '\$.a' AND c = '\$name' AND id = $x")

    fun char() = TransactionManager.current().exec("SELECT a FROM text_vaults${';'}")
}

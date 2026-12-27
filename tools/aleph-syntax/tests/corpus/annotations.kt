@file:JvmName("Annotated")
@file:Suppress("unused")

package sample

@Target(AnnotationTarget.CLASS, AnnotationTarget.PROPERTY)
@Retention(AnnotationRetention.RUNTIME)
annotation class Table(val name: String, val indexes: Array<String> = [])

@Table(name = "users", indexes = ["email"])
data class User(
    @field:Id @get:JvmName("key") val id: Long,
    @param:Size(max = 100) val email: String,
    @Deprecated("use id", ReplaceWith("id")) val legacyId: Long? = null,
)

class Service @Inject constructor(@Named("primary") private val store: Store) {
    @Volatile
    private var cache: Any? = null

    @Throws(IOException::class)
    fun load(@Suppress("UNUSED_PARAMETER") key: String) {
        @Suppress("UNCHECKED_CAST")
        val typed = cache as List<String>
    }
}

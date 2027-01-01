package shop.data

import org.jetbrains.exposed.v1.jdbc.deleteAll

class UserStoreTest {
    fun clear() {
        Users.deleteAll()
    }
}

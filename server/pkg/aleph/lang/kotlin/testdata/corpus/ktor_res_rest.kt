package shop.res

import io.ktor.resources.Resource

@Resource("{id}")
class UserById(val parent: Users = Users(), val key: Key)

@Resource(ORDERS)
class Orders

@Resource("/users")
class Users

const val ORDERS = "/v2/orders"
const val AUDIT = "/audit/log"
const val ADMIN = "/admin"

class Key(val raw: String)

package shop.res

import io.ktor.resources.Resource

@Resource("{id}")
class UserById(val parent: Users = Users(), val key: Key)

@Resource(ORDERS)
class Orders

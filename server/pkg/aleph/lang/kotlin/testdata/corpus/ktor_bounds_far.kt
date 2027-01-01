package shop.bounds

import io.ktor.resources.Resource

@Resource("c2")
class C2(val parent: C3)

@Resource("c4")
class C4(val parent: C5)

@Resource("c6")
class C6(val parent: C7)

@Resource("c8")
class C8(val parent: C9)

@Resource("/c10")
class C10

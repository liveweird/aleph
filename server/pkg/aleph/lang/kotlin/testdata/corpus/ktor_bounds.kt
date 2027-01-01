package shop.bounds

import io.ktor.resources.Resource
import io.ktor.server.application.Application
import io.ktor.server.resources.get
import io.ktor.server.routing.*

fun Application.bounds() {
    routing {
        route("/p100") { many() }
        route("/p101") { many() }
        route("/p102") { many() }
        route("/p103") { many() }
        route("/p104") { many() }
        route("/p105") { many() }
        route("/p106") { many() }
        route("/p107") { many() }
        route("/p108") { many() }
        route("/p109") { many() }
        route("/p110") { many() }
        route("/p111") { many() }
        route("/p112") { many() }
        route("/p113") { many() }
        route("/p114") { many() }
        route("/p115") { many() }
        route("/p116") { many() }
        route("/p117") { many() }
        route("/p118") { many() }
        route("/p119") { many() }
        route("/p120") { many() }
        route("/p121") { many() }
        route("/p122") { many() }
        route("/p123") { many() }
        route("/p124") { many() }
        route("/p125") { many() }
        route("/p126") { many() }
        route("/p127") { many() }
        route("/p128") { many() }
        route("/p129") { many() }
        route("/p130") { many() }
        route("/p131") { many() }
        route("/p132") { many() }
        route("/top") { step1() }
        get<C1> { }
    }
}

fun Route.many() {
    get("/many") { }
}

fun Route.step1() {
    step2()
}

fun Route.step2() {
    step3()
}

fun Route.step3() {
    step4()
}

fun Route.step4() {
    step5()
}

fun Route.step5() {
    step6()
}

fun Route.step6() {
    step7()
}

fun Route.step7() {
    step8()
}

fun Route.step8() {
    step9()
}

fun Route.step9() {
    get("/bottom") { }
}

@Resource("c1")
class C1(val parent: C2)

@Resource("c3")
class C3(val parent: C4)

@Resource("c5")
class C5(val parent: C6)

@Resource("c7")
class C7(val parent: C8)

@Resource("c9")
class C9(val parent: C10)


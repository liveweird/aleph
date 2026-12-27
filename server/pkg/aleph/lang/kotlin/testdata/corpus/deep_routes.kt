package shop.routes

import io.ktor.server.application.*
import io.ktor.server.routing.*

fun note() {}
fun Route.route(n: Int, block: () -> Unit) {}

fun Route.mount() {
    get {
        route("a") {
            route("a") {
                route("a") {
                    route("a") {
                        route("a") {
                            route("a") {
                                route("a") {
                                    route("a") {
                                        route("a") {
                                            route("a") {
                                                route("a") {
                                                    route("a") {
                                                        route("a") {
                                                            route("a") {
                                                                route("a") {
                                                                    route("a") {
                                                                        note()
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

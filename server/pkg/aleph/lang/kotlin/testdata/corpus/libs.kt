package shop.web

import io.ktor.server.application.*
import io.ktor.server.request.receive
import io.ktor.server.routing.get
import io.ktor.server.routing.route
import io.ktor.server.routing.routing
import io.ktor.util.AttributeKey
import kotlinx.coroutines.*
import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.r2dbc.selectAll
import org.jetbrains.exposed.v1.r2dbc.transactions.suspendTransaction
import org.jetbrains.exposed.v1.r2dbc.update
import org.jetbrains.exposed.v1.r2dbc.upsert

class Users {
    fun find(id: Int): String = ""
}

data class Write(val name: String)

val UsersKey = AttributeKey<Users>("Users")

object Goals : Table("goals") {
    val title = text("title")
}

fun ApplicationCall.caller(): String = ""

fun Application.configure() {
    val users = attributes[UsersKey]
    users.find(1)
    attributes.get(UsersKey).find(2)
    this.attributes.getOrNull(UsersKey)?.find(3)
    listOf(Users()).first().find(4)
    assert(true)
    routing {
        route("/x") {
            get("/y") {
                call.caller()
                call.attributes[UsersKey].find(5)
                val write = call.receive<Write>()
                write.name
                users.find(6)
            }
        }
    }
}

class Boxes(private val attributes: Map<AttributeKey<Users>, Int>) {
    fun count() {
        attributes[UsersKey].find(7)
    }
}

class Repo {
    private fun active(): Boolean = true

    private fun commit(): Int = 0

    private fun title(): Int = 0

    private fun index(): Int = 0

    suspend fun one() = suspendTransaction {
        active()
        commit()
        Goals.update({ active() }) {
            it[title] = ""
        }
        Goals.upsert(onUpdate = { active() }) {
            it[title] = ""
        }
        Goals.selectAll().where { active() }
        Goals.update {
            index()
        }
    }

    suspend fun two() {
        suspendTransaction {
            suspendTransaction {
                suspendTransaction {
                    suspendTransaction {
                        suspendTransaction {
                            suspendTransaction {
                                suspendTransaction {
                                    suspendTransaction {
                                        suspendTransaction {
                                            suspendTransaction {
                                                suspendTransaction {
                                                    suspendTransaction {
                                                        suspendTransaction {
                                                            suspendTransaction {
                                                                suspendTransaction {
                                                                    suspendTransaction {
                                                                        active()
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

    fun three() {
        Goals.update {
            Goals.update {
                Goals.update {
                    Goals.update {
                        Goals.update {
                            Goals.update {
                                Goals.update {
                                    Goals.update {
                                        Goals.update {
                                            Goals.update {
                                                Goals.update {
                                                    Goals.update {
                                                        Goals.update {
                                                            Goals.update {
                                                                Goals.update {
                                                                    Goals.update {
                                                                        active()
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

class Handlers {
    private fun call(): Int = 0

    fun Application.install() {
        routing {
            route("/deep") {
                route("/deep") {
                    route("/deep") {
                        route("/deep") {
                            route("/deep") {
                                route("/deep") {
                                    route("/deep") {
                                        route("/deep") {
                                            route("/deep") {
                                                route("/deep") {
                                                    route("/deep") {
                                                        route("/deep") {
                                                            route("/deep") {
                                                                route("/deep") {
                                                                    route("/deep") {
                                                                        route("/deep") {
                                                                            get("/x") { call.caller() }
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
}

fun fill(into: MutableList<Users>) {}

fun filled() {
    fill(mutableListOf(Users()))
    fill(arrayListOf(Users()))
    fill(listOf(Users()))
}

package shop.nested

import com.acme.audit.*
import io.ktor.server.routing.*
import kotlinx.coroutines.*

class Task

fun CoroutineScope.launch(task: Task) {}

fun note() {}

fun Route.mount() {
    get {
        launch {
            launch {
                launch {
                    launch {
                        launch {
                            launch {
                                launch {
                                    launch {
                                        launch {
                                            launch {
                                                launch {
                                                    launch {
                                                        launch {
                                                            launch {
                                                                launch {
                                                                    launch {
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

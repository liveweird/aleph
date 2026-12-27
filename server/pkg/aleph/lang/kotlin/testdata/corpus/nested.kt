package shop.nested

import org.acme.Gadget
import org.acme.Widget

class Tag {
    fun div(block: Tag.() -> Unit) {}

    fun text() {}
}

open class Special

fun html(block: Tag.() -> Unit) {}

fun later(block: () -> Unit) {}

fun mark() {}

fun each(block: (Tag) -> Unit) {}

class Node : Widget() {
    fun leaf() {}
}

fun <T : Gadget> T.wrap(block: Node.() -> Unit) {}

fun plain2() {
    html {
        div {
            text()
        }
    }
}

fun given2() {
    with(Tag()) {
        with(Tag()) {
            text()
        }
    }
}

fun library2() {
    Tag().apply {
        Tag().apply {
            text()
        }
    }
}

fun Tag.doubted2() {
    val special = this is Special
    div {
        div {
            text()
        }
    }
}

fun bare2() {
    later {
        later {
            mark()
        }
    }
}

fun item2() {
    each {
        each {
            it.text()
        }
    }
}

fun candidate2() {
    Node().wrap {
        wrap {
            leaf()
        }
    }
}

fun plain16() {
    html {
        div {
            div {
                div {
                    div {
                        div {
                            div {
                                div {
                                    div {
                                        div {
                                            div {
                                                div {
                                                    div {
                                                        div {
                                                            div {
                                                                div {
                                                                    text()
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

fun given16() {
    with(Tag()) {
        with(Tag()) {
            with(Tag()) {
                with(Tag()) {
                    with(Tag()) {
                        with(Tag()) {
                            with(Tag()) {
                                with(Tag()) {
                                    with(Tag()) {
                                        with(Tag()) {
                                            with(Tag()) {
                                                with(Tag()) {
                                                    with(Tag()) {
                                                        with(Tag()) {
                                                            with(Tag()) {
                                                                with(Tag()) {
                                                                    text()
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

fun library16() {
    Tag().apply {
        Tag().apply {
            Tag().apply {
                Tag().apply {
                    Tag().apply {
                        Tag().apply {
                            Tag().apply {
                                Tag().apply {
                                    Tag().apply {
                                        Tag().apply {
                                            Tag().apply {
                                                Tag().apply {
                                                    Tag().apply {
                                                        Tag().apply {
                                                            Tag().apply {
                                                                Tag().apply {
                                                                    text()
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

fun Tag.doubted16() {
    val special = this is Special
    div {
        div {
            div {
                div {
                    div {
                        div {
                            div {
                                div {
                                    div {
                                        div {
                                            div {
                                                div {
                                                    div {
                                                        div {
                                                            div {
                                                                div {
                                                                    text()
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

fun bare16() {
    later {
        later {
            later {
                later {
                    later {
                        later {
                            later {
                                later {
                                    later {
                                        later {
                                            later {
                                                later {
                                                    later {
                                                        later {
                                                            later {
                                                                later {
                                                                    mark()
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

fun item16() {
    each {
        each {
            each {
                each {
                    each {
                        each {
                            each {
                                each {
                                    each {
                                        each {
                                            each {
                                                each {
                                                    each {
                                                        each {
                                                            each {
                                                                each {
                                                                    it.text()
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

fun candidate16() {
    Node().wrap {
        wrap {
            wrap {
                wrap {
                    wrap {
                        wrap {
                            wrap {
                                wrap {
                                    wrap {
                                        wrap {
                                            wrap {
                                                wrap {
                                                    wrap {
                                                        wrap {
                                                            wrap {
                                                                wrap {
                                                                    leaf()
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

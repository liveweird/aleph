package shop

import org.springframework.web.bind.annotation.GetMapping as Read
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestMethod
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api")
class Books(private val name: String) {
    @Read("/books", "/novels")
    fun all(): String = name

    @PostMapping(value = ["/books/{id}"])
    fun add(id: String) = id

    @RequestMapping("/any", method = [RequestMethod.HEAD, RequestMethod.GET])
    suspend fun any() {
    }
}

@Read("/top")
fun top() {
}

interface Above

@RestController
class Shelf : Above {
    @Read("/shelf")
    fun shelf() {
    }
}

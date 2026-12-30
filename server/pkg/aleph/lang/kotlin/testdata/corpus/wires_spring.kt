package shop

import org.springframework.beans.factory.annotation.Autowired
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.stereotype.Component
import org.springframework.stereotype.Service as Served

interface Store

typealias Shelf = Store

@Component
class DiskStore : Store

class Clock

class Zone

@Configuration
class Clocks {
    @Bean
    fun clock() = Clock()

    @Bean
    fun zone(clock: Clock): Zone = Zone()
}

@Served
class Reader(
    private val store: Store,
    clock: Clock,
    @param:Value("\${app.none}") private val limit: DiskStore,
    private val zones: List<Zone>,
    @Qualifier("clock") private val other: Clock?,
    private val shelf: Shelf,
)

@Component
object Single

class ReaderTest(
    @Autowired private val store: Store,
    private val clock: Clock,
) {
    @Autowired
    lateinit var zone: Zone

    @Autowired
    private lateinit var single: Single
}

class Marked @Autowired constructor(private val store: Store)

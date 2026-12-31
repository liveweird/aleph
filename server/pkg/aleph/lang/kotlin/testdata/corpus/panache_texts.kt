package shop.panache

class KHeroTexts(private val heroes: KHeroRepository) {
    fun fragment(name: String) {
        heroes.find("name = :name and token = 'CANARY-kotlin'", name)
    }

    fun statement() {
        heroes.list("""
            from Villain
            where name = 'CANARY-raw'
        """.trimIndent())
    }

    fun template(name: String) {
        heroes.delete("name = '$name'")
    }

    fun entity(hero: KHero) {
        heroes.delete(hero)
    }
}

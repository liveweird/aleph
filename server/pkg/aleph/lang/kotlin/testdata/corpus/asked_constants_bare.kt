// Statements with nothing declared around them, as a script has: past an object that is written there no
// constant is read.
val q = "select bare"

run {
    object {
        fun inside() {
            em.createQuery(q)
        }
    }
}
em.createQuery(q)

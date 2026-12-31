// Statements with nothing declared around them, as a script has: an object written there is nothing that can
// be told apart, so from there on no local is read.
run {
    val q = "select bare"
    em.createQuery(q)
    object {
        fun inside() {
            em.createQuery(q)
        }
    }
    em.createQuery(q)
}

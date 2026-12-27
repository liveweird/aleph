/* parse-kotlin: the Kotlin binding of the aleph-syntax emitter. */
#include "language.h"

const TSLanguage *tree_sitter_kotlin(void);

const struct language_binding language_binding = {
    .program = "parse-kotlin",
    .name = "kotlin",
    .grammar = tree_sitter_kotlin,
};

/* parse-java: the binding of the aleph-syntax emitter for Java. */
#include "language.h"

const TSLanguage *tree_sitter_java(void);

const struct language_binding language_binding = {
    .program = "parse-java",
    .name = "java",
    .grammar = tree_sitter_java,
};

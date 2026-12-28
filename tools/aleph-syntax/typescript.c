/* parse-typescript: the binding of the aleph-syntax emitter for TypeScript. */
#include "language.h"

const TSLanguage *tree_sitter_typescript(void);

const struct language_binding language_binding = {
    .program = "parse-typescript",
    .name = "typescript",
    .grammar = tree_sitter_typescript,
};

/* parse-tsx: the binding of the aleph-syntax emitter for TypeScript with JSX, which also reads JavaScript. */
#include "language.h"

const TSLanguage *tree_sitter_tsx(void);

const struct language_binding language_binding = {
    .program = "parse-tsx",
    .name = "tsx",
    .grammar = tree_sitter_tsx,
};

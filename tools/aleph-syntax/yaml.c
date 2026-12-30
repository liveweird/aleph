#include "language.h"

extern const TSLanguage *tree_sitter_yaml(void);

const struct language_binding language_binding = {
    .program = "parse-yaml",
    .name = "yaml",
    .grammar = tree_sitter_yaml,
};

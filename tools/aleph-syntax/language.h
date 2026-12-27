/* What a language adds to the generic emitter. One binding per parser program. */
#ifndef ALEPH_SYNTAX_LANGUAGE_H
#define ALEPH_SYNTAX_LANGUAGE_H

#include <tree_sitter/api.h>

struct language_binding {
    const char *program; /* the program's name, for messages and --version */
    const char *name;    /* the language column of the H line */
    const TSLanguage *(*grammar)(void);
};

extern const struct language_binding language_binding;

#endif

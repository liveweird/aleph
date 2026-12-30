/* What a program adds to the generic emitter: how the text of its language becomes nodes. One binding per
 * parser program. Those with a grammar have tree.c do it; the others do it themselves. */
#ifndef ALEPH_SYNTAX_LANGUAGE_H
#define ALEPH_SYNTAX_LANGUAGE_H

#include <stdint.h>
#include <stdio.h>
#include <tree_sitter/api.h>

#include "stream.h"

struct language_binding {
    const char *program; /* the program's name, for messages and --version */
    const char *name;    /* the language column of the H line */
    const TSLanguage *(*grammar)(void); /* NULL where the program reads the text itself */
};

extern const struct language_binding language_binding;

/* What reading a file came to, for its E line. */
struct outcome {
    enum status status;
    uint64_t nodes;
    uint64_t errors;
};

/* The S and D lines and R: what the N lines of this program may name. */
void language_symbols(FILE *out);

/* Writes the N lines of one file; a file over a limit gets none. Returns -1 when the reader cannot be set up,
 * which is a fault of the program, not of the file. */
int language_read(FILE *out, const char *text, uint32_t length, const struct limits *limits,
                  struct outcome *outcome);

#endif

/* The aleph-syntax stream, .claude/docs/syntax-format.md. */
#ifndef ALEPH_SYNTAX_STREAM_H
#define ALEPH_SYNTAX_STREAM_H

#include <stdint.h>
#include <stdio.h>
#include <tree_sitter/api.h>

#include "parse.h"

#define STREAM_VERSION 1

/* H, S, D and R. */
void stream_header(FILE *out, const char *language_name, const char *tool_version, const TSLanguage *language);

/* The F line, which the caller flushes before it parses. */
void stream_file(FILE *out, uint64_t id, uint64_t bytes);

/* The N lines of a tree. */
void stream_nodes(FILE *out, const TSTree *tree);

/* The E line. */
void stream_end_of_file(FILE *out, uint64_t id, enum status status, uint64_t nodes, uint64_t errors);

/* The Z line. */
void stream_end(FILE *out, size_t files);

#endif

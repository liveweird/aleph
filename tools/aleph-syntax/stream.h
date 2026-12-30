/* The aleph-syntax stream, .claude/docs/syntax-format.md: the lines that every program writes alike, and the
 * limits and statuses they speak of. */
#ifndef ALEPH_SYNTAX_STREAM_H
#define ALEPH_SYNTAX_STREAM_H

#include <inttypes.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

#define STREAM_VERSION 1

struct limits {
    uint64_t max_bytes;
    uint64_t max_nodes;
    uint32_t max_depth; /* the root is at depth 0 */
    uint64_t timeout_ms;
};

enum status {
    STATUS_OK,
    STATUS_ERRORS, /* the nodes are still valid */
    STATUS_TOO_LARGE,
    STATUS_TIMEOUT,
    STATUS_TOO_DEEP,
    STATUS_TOO_MANY_NODES,
    STATUS_UNREADABLE,
};

/* The H line, which the S, D and R lines follow. */
void stream_header(FILE *out, const char *language_name, const char *tool_version);

/* The F line, which the caller flushes before it parses. */
void stream_file(FILE *out, uint64_t id, uint64_t bytes);

/* The E line. */
void stream_end_of_file(FILE *out, uint64_t id, enum status status, uint64_t nodes, uint64_t errors);

/* The Z line. */
void stream_end(FILE *out, size_t files);

#endif

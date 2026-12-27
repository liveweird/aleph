/* One file from text to tree, within the limits. */
#ifndef ALEPH_SYNTAX_PARSE_H
#define ALEPH_SYNTAX_PARSE_H

#include <stdint.h>
#include <tree_sitter/api.h>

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

struct parsed {
    enum status status;
    TSTree *tree; /* owned by the caller; NULL unless the status is STATUS_OK or STATUS_ERRORS */
    uint64_t nodes;
    uint64_t errors;
};

/* One node of the concrete tree, in document order. */
typedef void node_visitor(void *context, uint32_t depth, TSNode node, TSFieldId field);

/* Returns -1 when the parser cannot be set up, which is a fault of the program, not of the file. */
int parse_text(const TSLanguage *language, const char *text, uint32_t length, const struct limits *limits,
               struct parsed *parsed);

/* Visits every node without recursion, so that a deep tree cannot overflow the stack. */
void parse_visit(const TSTree *tree, node_visitor *visitor, void *context);

#endif

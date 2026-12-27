#include "parse.h"

#include <stdbool.h>
#include <stdlib.h>
#include <time.h>

/* The text is handed to the lexer in pieces of this size, so that it keeps coming back for more. */
#define CHUNK_BYTES 4096u
/* How often the walk over a finished tree looks at the clock. */
#define NODES_PER_CLOCK_CHECK 4096u

struct reading {
    const char *text;
    uint32_t length;
    uint64_t deadline; /* in milliseconds on the monotonic clock */
    bool expired;
    /* The piece handed out last. */
    uint32_t chunk_start;
    uint32_t chunk_length;
};

static uint64_t now_ms(void) {
    struct timespec time;
    if (clock_gettime(CLOCK_MONOTONIC, &time) != 0) abort();
    return (uint64_t)time.tv_sec * 1000u + (uint64_t)time.tv_nsec / 1000000u;
}

static bool expired(struct reading *reading) {
    if (!reading->expired && now_ms() >= reading->deadline) reading->expired = true;
    return reading->expired;
}

/* The time limit uses the parser's own two ways in, never a signal. The progress callback stops
 * the parse between two parse actions. While the lexer recovers from an error it can work for a
 * long time without reaching that callback, so after the deadline this callback also reports the
 * end of the text, and the lexer runs out.
 *
 * One request must still be answered with text. When a piece ends inside a character, the lexer asks
 * again for a piece from where that character starts, inside the one it has, and decodes the answer
 * without looking whether it got any (tree-sitter's lexer.c, ts_lexer__get_lookahead). Given nothing
 * it reads address zero, so it gets one blank. */
static const char *read_chunk(void *payload, uint32_t byte, TSPoint point, uint32_t *bytes_read) {
    struct reading *reading = payload;
    (void)point;
    const char *text = "";
    uint32_t length = 0;
    if (byte < reading->length) {
        if (!expired(reading)) {
            uint32_t left = reading->length - byte;
            text = reading->text + byte;
            length = left < CHUNK_BYTES ? left : CHUNK_BYTES;
        } else if (byte >= reading->chunk_start && byte - reading->chunk_start < reading->chunk_length) {
            text = " ";
            length = 1;
        }
    }
    reading->chunk_start = byte;
    reading->chunk_length = length;
    *bytes_read = length;
    return text;
}

static bool keep_within_time(TSParseState *state) { return expired(state->payload); }

struct walk {
    TSTreeCursor cursor;
    uint32_t depth;
    bool done;
};

static struct walk walk_start(const TSTree *tree) {
    struct walk walk = {.cursor = ts_tree_cursor_new(ts_tree_root_node(tree)), .depth = 0, .done = false};
    return walk;
}

static void walk_advance(struct walk *walk) {
    if (ts_tree_cursor_goto_first_child(&walk->cursor)) {
        walk->depth++;
        return;
    }
    while (!ts_tree_cursor_goto_next_sibling(&walk->cursor)) {
        if (!ts_tree_cursor_goto_parent(&walk->cursor)) {
            walk->done = true;
            return;
        }
        walk->depth--;
    }
}

/* Counts the nodes and checks the limits before anything is written, so that a file that is over a
 * limit contributes no node at all. */
static enum status measure(const TSTree *tree, const struct limits *limits, struct reading *reading,
                           struct parsed *parsed) {
    struct walk walk = walk_start(tree);
    enum status status = STATUS_OK;
    for (; !walk.done; walk_advance(&walk)) {
        TSNode node = ts_tree_cursor_current_node(&walk.cursor);
        if (walk.depth > limits->max_depth) {
            status = STATUS_TOO_DEEP;
            break;
        }
        if (parsed->nodes >= limits->max_nodes) {
            status = STATUS_TOO_MANY_NODES;
            break;
        }
        /* A wrong offset would be a fault in the parser. Stop loudly rather than pass it on. */
        if (ts_node_start_byte(node) > ts_node_end_byte(node) || ts_node_end_byte(node) > reading->length) abort();
        parsed->nodes++;
        if (ts_node_is_error(node) || ts_node_is_missing(node)) parsed->errors++;
        if (parsed->nodes % NODES_PER_CLOCK_CHECK == 0 && expired(reading)) {
            status = STATUS_TIMEOUT;
            break;
        }
    }
    ts_tree_cursor_delete(&walk.cursor);
    /* has_error also covers a missing token that the grammar hides, which no node shows. */
    if (status == STATUS_OK && (parsed->errors > 0 || ts_node_has_error(ts_tree_root_node(tree))))
        status = STATUS_ERRORS;
    return status;
}

int parse_text(const TSLanguage *language, const char *text, uint32_t length, const struct limits *limits,
               struct parsed *parsed) {
    parsed->status = STATUS_TIMEOUT;
    parsed->tree = NULL;
    parsed->nodes = 0;
    parsed->errors = 0;

    /* A parser per file: nothing one file leaves behind can reach the next. */
    TSParser *parser = ts_parser_new();
    if (parser == NULL || !ts_parser_set_language(parser, language)) {
        ts_parser_delete(parser);
        return -1;
    }

    uint64_t start = now_ms();
    struct reading reading = {
        .text = text,
        .length = length,
        .deadline = limits->timeout_ms > UINT64_MAX - start ? UINT64_MAX : start + limits->timeout_ms,
        .expired = false,
        .chunk_start = 0,
        .chunk_length = 0,
    };
    TSInput input = {.payload = &reading, .read = read_chunk, .encoding = TSInputEncodingUTF8, .decode = NULL};
    TSParseOptions options = {.payload = &reading, .progress_callback = keep_within_time};
    TSTree *tree = ts_parser_parse_with_options(parser, NULL, input, options);
    ts_parser_delete(parser);

    /* A tree built after the deadline may rest on a text that was cut short: discard it. */
    if (tree != NULL && !reading.expired) {
        parsed->status = measure(tree, limits, &reading, parsed);
        if (parsed->status == STATUS_OK || parsed->status == STATUS_ERRORS) {
            parsed->tree = tree;
            return 0;
        }
    } else if (tree == NULL && !reading.expired) {
        return -1;
    }
    ts_tree_delete(tree);
    parsed->nodes = 0;
    parsed->errors = 0;
    return 0;
}

void parse_visit(const TSTree *tree, node_visitor *visitor, void *context) {
    struct walk walk = walk_start(tree);
    for (; !walk.done; walk_advance(&walk))
        visitor(context, walk.depth, ts_tree_cursor_current_node(&walk.cursor),
                ts_tree_cursor_current_field_id(&walk.cursor));
    ts_tree_cursor_delete(&walk.cursor);
}

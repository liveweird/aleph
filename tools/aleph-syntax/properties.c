/* parse-properties: the Java properties format, read as java.util.Properties reads it. It uses no grammar: a
 * parser that recovers from errors could take a piece of a value for a key. It says where each key, separator
 * and value stands. A node holds a key or a value and never both, and no line of the stream holds text.
 *
 *   file
 *     property      from its key to the end of its last line
 *       key         with the line joins inside it; empty on a line that starts with a separator
 *       = or :      where the line has one
 *       value       where one is written
 *
 * Comments and blank lines are in no node. A byte-order mark is passed over, which java.util.Properties
 * would read as the start of the first key. Every text is well formed, so the status is never `errors`. */
#include <stdbool.h>
#include <stdlib.h>
#include <time.h>

#include "language.h"

const struct language_binding language_binding = {
    .program = "parse-properties",
    .name = "properties",
    .grammar = NULL,
};

enum symbol { SYMBOL_FILE = 1, SYMBOL_PROPERTY, SYMBOL_KEY, SYMBOL_VALUE, SYMBOL_EQUALS, SYMBOL_COLON };

/* How often the reading looks at the clock. */
#define PROPERTIES_PER_CLOCK_CHECK 4096u

struct reading {
    const char *text;
    uint32_t length;
    uint32_t at;
};

struct property {
    uint32_t start;
    uint32_t key_end;
    uint32_t separator; /* where it is, when `separated` */
    uint32_t value_start;
    uint32_t value_end; /* value_start where there is no value */
    uint32_t end;
    bool separated;
};

static bool is_blank(char c) { return c == ' ' || c == '\t' || c == '\f'; }

static bool is_break(char c) { return c == '\n' || c == '\r'; }

/* Whether the logical line ends here, given that a join is not one of its ends. */
static bool at_end(const struct reading *reading) {
    return reading->at >= reading->length || is_break(reading->text[reading->at]);
}

static void pass_break(struct reading *reading) {
    bool pair = reading->text[reading->at] == '\r' && reading->length - reading->at > 1 &&
                reading->text[reading->at + 1] == '\n';
    reading->at += pair ? 2u : 1u;
}

static void pass_blanks(struct reading *reading) {
    while (reading->at < reading->length && is_blank(reading->text[reading->at])) reading->at++;
}

/* At a backslash that ends a natural line, which joins the next one to it: passes it, the line's end and the
 * blanks the next line starts with. A backslash that ends the file is passed too. Says whether it did. */
static bool pass_join(struct reading *reading) {
    if (reading->at >= reading->length || reading->text[reading->at] != '\\') return false;
    if (reading->length - reading->at == 1) {
        reading->at++;
        return true;
    }
    if (!is_break(reading->text[reading->at + 1])) return false;
    reading->at++;
    pass_break(reading);
    pass_blanks(reading);
    return true;
}

static void pass_blanks_and_joins(struct reading *reading) {
    while (!at_end(reading)) {
        if (is_blank(reading->text[reading->at])) reading->at++;
        else if (!pass_join(reading)) return;
    }
}

/* One character of a key or a value, or the two of an escape. Never called at a join or an end. */
static void pass_character(struct reading *reading) {
    reading->at += reading->text[reading->at] == '\\' ? 2u : 1u;
}

/* The next logical line that is no comment and not blank; false when there is none. */
static bool next_property(struct reading *reading, struct property *property) {
    for (;;) {
        pass_blanks(reading);
        if (reading->at >= reading->length) return false;
        char first = reading->text[reading->at];
        if (is_break(first)) pass_break(reading);
        /* Nothing of a line is read yet, so what a join leads to starts one, and may be a comment. */
        else if (first == '#' || first == '!') while (!at_end(reading)) reading->at++;
        else if (!pass_join(reading)) break;
    }
    property->start = reading->at;
    property->key_end = reading->at;
    while (!at_end(reading)) {
        char c = reading->text[reading->at];
        if (c == '=' || c == ':' || is_blank(c)) break;
        if (pass_join(reading)) continue;
        pass_character(reading);
        property->key_end = reading->at;
    }
    property->end = property->key_end;
    pass_blanks_and_joins(reading);
    property->separated =
        !at_end(reading) && (reading->text[reading->at] == '=' || reading->text[reading->at] == ':');
    property->separator = reading->at;
    if (property->separated) {
        property->end = ++reading->at;
        pass_blanks_and_joins(reading);
    }
    property->value_start = reading->at;
    property->value_end = reading->at;
    while (!at_end(reading)) {
        if (pass_join(reading)) continue;
        pass_character(reading);
        property->value_end = reading->at;
    }
    if (property->value_end > property->value_start) property->end = property->value_end;
    if (reading->at < reading->length) pass_break(reading);
    return true;
}

static struct reading reading_of(const char *text, uint32_t length) {
    bool marked = length >= 3 && text[0] == '\xEF' && text[1] == '\xBB' && text[2] == '\xBF';
    struct reading reading = {.text = text, .length = length, .at = marked ? 3u : 0u};
    return reading;
}

static uint64_t now_ms(void) {
    struct timespec time;
    if (clock_gettime(CLOCK_MONOTONIC, &time) != 0) abort();
    return (uint64_t)time.tv_sec * 1000u + (uint64_t)time.tv_nsec / 1000000u;
}

/* Counts the nodes and checks the limits before anything is written, so that a file that is over a limit
 * contributes no node at all. */
static enum status measure(const char *text, uint32_t length, const struct limits *limits, uint64_t *nodes) {
    uint64_t start = now_ms();
    struct reading reading = reading_of(text, length);
    struct property property;
    uint64_t properties = 0;
    *nodes = 1;
    while (next_property(&reading, &property)) {
        /* A key and a value are two levels under the file. */
        if (limits->max_depth < 2) return STATUS_TOO_DEEP;
        *nodes += 2u + (property.separated ? 1u : 0u) + (property.value_end > property.value_start ? 1u : 0u);
        if (*nodes > limits->max_nodes) return STATUS_TOO_MANY_NODES;
        if (++properties % PROPERTIES_PER_CLOCK_CHECK == 0 && now_ms() - start >= limits->timeout_ms)
            return STATUS_TIMEOUT;
    }
    return STATUS_OK;
}

static void put_node(FILE *out, unsigned depth, enum symbol symbol, uint32_t start, uint32_t end) {
    fprintf(out, "N\t%u\t%u\t0\t%" PRIu32 "\t%" PRIu32 "\t0\n", depth, (unsigned)symbol, start, end);
}

void language_symbols(FILE *out) {
    fprintf(out,
            "S\t%d\t1\tfile\nS\t%d\t1\tproperty\nS\t%d\t1\tkey\nS\t%d\t1\tvalue\nS\t%d\t0\t=\nS\t%d\t0\t:\nR\n",
            SYMBOL_FILE, SYMBOL_PROPERTY, SYMBOL_KEY, SYMBOL_VALUE, SYMBOL_EQUALS, SYMBOL_COLON);
}

int language_read(FILE *out, const char *text, uint32_t length, const struct limits *limits,
                  struct outcome *outcome) {
    uint64_t nodes = 0;
    outcome->status = measure(text, length, limits, &nodes);
    outcome->nodes = 0;
    outcome->errors = 0;
    if (outcome->status != STATUS_OK) return 0;
    outcome->nodes = nodes;
    put_node(out, 0, SYMBOL_FILE, 0, length);
    struct reading reading = reading_of(text, length);
    struct property property;
    while (next_property(&reading, &property)) {
        put_node(out, 1, SYMBOL_PROPERTY, property.start, property.end);
        put_node(out, 2, SYMBOL_KEY, property.start, property.key_end);
        if (property.separated)
            put_node(out, 2, reading.text[property.separator] == '=' ? SYMBOL_EQUALS : SYMBOL_COLON,
                     property.separator, property.separator + 1);
        if (property.value_end > property.value_start)
            put_node(out, 2, SYMBOL_VALUE, property.value_start, property.value_end);
    }
    return 0;
}

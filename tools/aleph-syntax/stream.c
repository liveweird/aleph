#include "stream.h"

#include <inttypes.h>

/* The symbol of an error node. The grammar's tables do not list it, so the header adds it. */
#define ERROR_SYMBOL ((TSSymbol)0xFFFF)

static const char *const STATUS_NAMES[] = {
    [STATUS_OK] = "ok",
    [STATUS_ERRORS] = "errors",
    [STATUS_TOO_LARGE] = "too_large",
    [STATUS_TIMEOUT] = "timeout",
    [STATUS_TOO_DEEP] = "too_deep",
    [STATUS_TOO_MANY_NODES] = "too_many_nodes",
    [STATUS_UNREADABLE] = "unreadable",
};

/* A name may hold any byte but NUL; the four that would break a line or a column are escaped. */
static void put_name(FILE *out, const char *name) {
    for (const char *c = name; c != NULL && *c != '\0'; c++) {
        switch (*c) {
        case '\\': fputs("\\\\", out); break;
        case '\t': fputs("\\t", out); break;
        case '\n': fputs("\\n", out); break;
        case '\r': fputs("\\r", out); break;
        default: fputc(*c, out); break;
        }
    }
}

static void put_symbol(FILE *out, const TSLanguage *language, TSSymbol symbol, int named) {
    fprintf(out, "S\t%u\t%d\t", (unsigned)symbol, named);
    put_name(out, ts_language_symbol_name(language, symbol));
    fputc('\n', out);
}

void stream_header(FILE *out, const char *language_name, const char *tool_version, const TSLanguage *language) {
    fprintf(out, "H\taleph-syntax\t%d\t%s\t%s\n", STREAM_VERSION, language_name, tool_version);
    uint32_t symbols = ts_language_symbol_count(language);
    for (uint32_t id = 0; id < symbols && id < ERROR_SYMBOL; id++) {
        TSSymbolType type = ts_language_symbol_type(language, (TSSymbol)id);
        put_symbol(out, language, (TSSymbol)id, type == TSSymbolTypeRegular || type == TSSymbolTypeSupertype);
    }
    put_symbol(out, language, ERROR_SYMBOL, 1);
    uint32_t fields = ts_language_field_count(language);
    for (uint32_t id = 1; id <= fields && id <= UINT16_MAX; id++) {
        fprintf(out, "D\t%" PRIu32 "\t", id);
        put_name(out, ts_language_field_name_for_id(language, (TSFieldId)id));
        fputc('\n', out);
    }
    fputs("R\n", out);
}

void stream_file(FILE *out, uint64_t id, uint64_t bytes) {
    fprintf(out, "F\t%" PRIu64 "\t%" PRIu64 "\n", id, bytes);
}

static void put_node(void *context, uint32_t depth, TSNode node, TSFieldId field) {
    unsigned flags = (ts_node_is_error(node) ? 1u : 0u) | (ts_node_is_missing(node) ? 2u : 0u) |
                     (ts_node_is_extra(node) ? 4u : 0u);
    fprintf(context, "N\t%" PRIu32 "\t%u\t%u\t%" PRIu32 "\t%" PRIu32 "\t%u\n", depth, (unsigned)ts_node_symbol(node),
            (unsigned)field, ts_node_start_byte(node), ts_node_end_byte(node), flags);
}

void stream_nodes(FILE *out, const TSTree *tree) { parse_visit(tree, put_node, out); }

void stream_end_of_file(FILE *out, uint64_t id, enum status status, uint64_t nodes, uint64_t errors) {
    fprintf(out, "E\t%" PRIu64 "\t%s\t%" PRIu64 "\t%" PRIu64 "\n", id, STATUS_NAMES[status], nodes, errors);
}

void stream_end(FILE *out, size_t files) { fprintf(out, "Z\t%zu\n", files); }

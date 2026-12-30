/* The programs with a tree-sitter grammar: its symbols and fields for the header, and the tree of a file as N
 * lines. */
#include "language.h"
#include "parse.h"

/* The symbol of an error node. The grammar's tables do not list it, so the header adds it. */
#define ERROR_SYMBOL ((TSSymbol)0xFFFF)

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

void language_symbols(FILE *out) {
    const TSLanguage *language = language_binding.grammar();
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

static void put_node(void *context, uint32_t depth, TSNode node, TSFieldId field) {
    unsigned flags = (ts_node_is_error(node) ? 1u : 0u) | (ts_node_is_missing(node) ? 2u : 0u) |
                     (ts_node_is_extra(node) ? 4u : 0u);
    fprintf(context, "N\t%" PRIu32 "\t%u\t%u\t%" PRIu32 "\t%" PRIu32 "\t%u\n", depth, (unsigned)ts_node_symbol(node),
            (unsigned)field, ts_node_start_byte(node), ts_node_end_byte(node), flags);
}

int language_read(FILE *out, const char *text, uint32_t length, const struct limits *limits,
                  struct outcome *outcome) {
    struct parsed parsed;
    if (parse_text(language_binding.grammar(), text, length, limits, &parsed) != 0) return -1;
    if (parsed.tree != NULL) {
        parse_visit(parsed.tree, put_node, out);
        ts_tree_delete(parsed.tree);
    }
    outcome->status = parsed.status;
    outcome->nodes = parsed.nodes;
    outcome->errors = parsed.errors;
    return 0;
}

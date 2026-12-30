#include "stream.h"

static const char *const STATUS_NAMES[] = {
    [STATUS_OK] = "ok",
    [STATUS_ERRORS] = "errors",
    [STATUS_TOO_LARGE] = "too_large",
    [STATUS_TIMEOUT] = "timeout",
    [STATUS_TOO_DEEP] = "too_deep",
    [STATUS_TOO_MANY_NODES] = "too_many_nodes",
    [STATUS_UNREADABLE] = "unreadable",
};

void stream_header(FILE *out, const char *language_name, const char *tool_version) {
    fprintf(out, "H\taleph-syntax\t%d\t%s\t%s\n", STREAM_VERSION, language_name, tool_version);
}

void stream_file(FILE *out, uint64_t id, uint64_t bytes) {
    fprintf(out, "F\t%" PRIu64 "\t%" PRIu64 "\n", id, bytes);
}

void stream_end_of_file(FILE *out, uint64_t id, enum status status, uint64_t nodes, uint64_t errors) {
    fprintf(out, "E\t%" PRIu64 "\t%s\t%" PRIu64 "\t%" PRIu64 "\n", id, STATUS_NAMES[status], nodes, errors);
}

void stream_end(FILE *out, size_t files) { fprintf(out, "Z\t%zu\n", files); }

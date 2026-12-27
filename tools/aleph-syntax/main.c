/* Parses files with tree-sitter and writes their syntax trees as an aleph-syntax stream. It says
 * what is in the text and nothing about what it means; .claude/docs/syntax-format.md. */
#include <locale.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "input.h"
#include "language.h"
#include "parse.h"
#include "sandbox.h"
#include "stream.h"

#ifndef TOOL_VERSION
#error "build.sh defines TOOL_VERSION from sources.pins"
#endif

#define EXIT_USAGE 2
#define EXIT_SANDBOX 3 /* a step of the sandbox failed; nothing more is parsed */

/* What a file's processor time may exceed its time limit by: the longest single step measured in
 * tree-sitter took 3.4 s, and a tree of two million nodes is written in under 1 s. */
#define GRACE_SECONDS 5u

#define OUTPUT_BUFFER_BYTES (64u * 1024)

/* The upper bounds keep every size inside the 32 bits tree-sitter counts bytes and nodes in. */
#define MOST_BYTES (UINT64_C(256) * 1024 * 1024)
#define MOST_NODES UINT64_C(1000000000)
#define MOST_DEPTH UINT64_C(1000000)
#define MOST_TIMEOUT_MS UINT64_C(3600000)
#define MOST_MEMORY (UINT64_C(64) * 1024 * 1024 * 1024)

struct options {
    const char *list;
    const char *file;
    struct limits limits;
    uint64_t max_memory;
    bool version;
};

static int usage(void) {
    fprintf(stderr,
            "usage: %s (--files-from LIST | --file PATH) [--max-bytes N] [--max-nodes N] [--max-depth N]\n"
            "       [--timeout-ms N] [--max-memory BYTES]\n"
            "       %s --version\n",
            language_binding.program, language_binding.program);
    return EXIT_USAGE;
}

/* A whole number from 1 to `most`, written in digits only. */
static bool parse_limit(const char *text, uint64_t most, uint64_t *value) {
    uint64_t result = 0;
    if (*text == '\0') return false;
    for (; *text != '\0'; text++) {
        if (*text < '0' || *text > '9') return false;
        uint64_t digit = (uint64_t)(*text - '0');
        if (result > (most - digit) / 10) return false;
        result = result * 10 + digit;
    }
    *value = result;
    return result >= 1;
}

static bool parse_options(int argc, char **argv, struct options *options) {
    uint64_t depth = options->limits.max_depth;
    for (int i = 1; i < argc; i++) {
        const char *name = argv[i];
        if (strcmp(name, "--version") == 0) {
            options->version = true;
            continue;
        }
        if (i + 1 == argc) return false;
        const char *value = argv[++i];
        if (strcmp(name, "--files-from") == 0) options->list = value;
        else if (strcmp(name, "--file") == 0) options->file = value;
        else if (strcmp(name, "--max-bytes") == 0) {
            if (!parse_limit(value, MOST_BYTES, &options->limits.max_bytes)) return false;
        } else if (strcmp(name, "--max-nodes") == 0) {
            if (!parse_limit(value, MOST_NODES, &options->limits.max_nodes)) return false;
        } else if (strcmp(name, "--max-depth") == 0) {
            if (!parse_limit(value, MOST_DEPTH, &depth)) return false;
        } else if (strcmp(name, "--timeout-ms") == 0) {
            if (!parse_limit(value, MOST_TIMEOUT_MS, &options->limits.timeout_ms)) return false;
        } else if (strcmp(name, "--max-memory") == 0) {
            if (!parse_limit(value, MOST_MEMORY, &options->max_memory)) return false;
        } else return false;
    }
    options->limits.max_depth = (uint32_t)depth;
    return options->version || (options->list == NULL) != (options->file == NULL);
}

/* Writes one file's part of the stream. Returns 0, or the exit code when the run cannot go on. */
static int emit_file(const TSLanguage *language, const struct input *input, const struct limits *limits) {
    stream_file(stdout, input->id, input->bytes);
    /* Before parsing: after a crash or a kill, the last F line without an E line names the file. */
    if (fflush(stdout) != 0) return EXIT_FAILURE;
    if (sandbox_file_budget() != 0) return EXIT_SANDBOX;

    struct parsed parsed = {.status = STATUS_UNREADABLE, .tree = NULL, .nodes = 0, .errors = 0};
    if (input->state == INPUT_TOO_LARGE) {
        parsed.status = STATUS_TOO_LARGE;
    } else if (input->state == INPUT_READY) {
        /* The size is at most MOST_BYTES, so it fits. */
        if (parse_text(language, input->text, (uint32_t)input->bytes, limits, &parsed) != 0) return EXIT_FAILURE;
    }
    if (parsed.tree != NULL) {
        stream_nodes(stdout, parsed.tree);
        ts_tree_delete(parsed.tree);
    }
    stream_end_of_file(stdout, input->id, parsed.status, parsed.nodes, parsed.errors);
    return ferror(stdout) != 0 ? EXIT_FAILURE : 0;
}

static uint64_t bytes_held(const struct input_set *inputs) {
    uint64_t total = 0;
    for (size_t i = 0; i < inputs->count; i++) {
        if (inputs->items[i].state == INPUT_READY) total += inputs->items[i].bytes;
    }
    return total;
}

static int run(const struct input_set *inputs, const struct limits *limits) {
    const TSLanguage *language = language_binding.grammar();
    stream_header(stdout, language_binding.name, TOOL_VERSION, language);
    for (size_t i = 0; i < inputs->count; i++) {
        int result = emit_file(language, &inputs->items[i], limits);
        if (result != 0) return result;
    }
    stream_end(stdout, inputs->count);
    return fflush(stdout) != 0 || ferror(stdout) != 0 ? EXIT_FAILURE : 0;
}

int main(int argc, char **argv) {
    /* Set before the first output: left to itself, stdio asks the kernel about the descriptor. */
    static char output[OUTPUT_BUFFER_BYTES];
    if (setvbuf(stdout, output, _IOFBF, sizeof output) != 0) return EXIT_FAILURE;

    struct options options = {
        .list = NULL,
        .file = NULL,
        .limits = {.max_bytes = UINT64_C(1024) * 1024, .max_nodes = 2000000, .max_depth = 2000, .timeout_ms = 10000},
        /* A file of 1 MiB of ordinary code needs about 100 MiB at most, one flat list of numbers 182 MiB. */
        .max_memory = UINT64_C(512) * 1024 * 1024,
        .version = false,
    };
    if (!parse_options(argc, argv, &options)) return usage();
    if (options.version) {
        printf("%s %s\n", language_binding.program, TOOL_VERSION);
        return fflush(stdout) != 0 ? EXIT_FAILURE : EXIT_SUCCESS;
    }

    /* The grammar's scanner asks the C library what is a letter. A fixed Unicode locale makes that
     * the same in every environment, and right for names that are not ASCII. */
    if (setlocale(LC_CTYPE, "C.UTF-8") == NULL) {
        fprintf(stderr, "aleph-syntax: the C.UTF-8 locale is missing\n");
        return EXIT_FAILURE;
    }

    /* 1. Read everything. */
    struct input_set inputs;
    size_t max_bytes = (size_t)options.limits.max_bytes;
    int read = options.list != NULL ? input_read_list(options.list, max_bytes, &inputs)
                                    : input_read_one(options.file, max_bytes, &inputs);
    if (read != 0) return EXIT_USAGE;

    /* 2. Nothing below this line needs the file system, the network or another process. The files are
     * held already, so they come on top of the memory for parsing: a large batch must not make its
     * first file look like one that ran out. */
    struct sandbox_limits sandbox = {
        .memory_bytes = options.max_memory + bytes_held(&inputs),
        .file_seconds = (options.limits.timeout_ms + 999) / 1000 + GRACE_SECONDS,
        .files = inputs.count,
    };
    if (sandbox_enter(&sandbox) != 0) return EXIT_SANDBOX;

    /* 3. Parse and write. */
    int result = run(&inputs, &options.limits);
    input_free(&inputs);
    if (result != 0) fprintf(stderr, "aleph-syntax: the stream could not be completed\n");
    return result;
}

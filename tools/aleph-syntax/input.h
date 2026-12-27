/* The files of one run. All of them are read before any of them is parsed, so that nothing needs
 * the file system once parsing has started. */
#ifndef ALEPH_SYNTAX_INPUT_H
#define ALEPH_SYNTAX_INPUT_H

#include <stddef.h>
#include <stdint.h>

enum input_state { INPUT_READY, INPUT_TOO_LARGE, INPUT_UNREADABLE };

struct input {
    uint64_t id;
    enum input_state state;
    char *text;     /* owned; NULL unless INPUT_READY */
    uint64_t bytes; /* the file's size; 0 when it is unreadable */
};

struct input_set {
    struct input *items; /* owned */
    size_t count;
};

/* Reads every file named by a list of "<id> TAB <path>" lines. Returns 0, or -1 after printing why
 * the list cannot be used. A file that cannot be read is not an error: it gets a state. */
int input_read_list(const char *list_path, size_t max_bytes, struct input_set *set);

/* The same for one file, with id 1. */
int input_read_one(const char *path, size_t max_bytes, struct input_set *set);

void input_free(struct input_set *set);

#endif

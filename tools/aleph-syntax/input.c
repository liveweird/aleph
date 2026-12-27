#include "input.h"

#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

/* The list is written by the worker; these bounds only stop a mistake from eating the memory. */
#define MAX_LIST_BYTES ((size_t)16 * 1024 * 1024)
#define MAX_FILES ((size_t)100000)

/* Messages never name a path: the reader of the log may not be allowed to see the file system. */
static void complain(const char *what) { fprintf(stderr, "aleph-syntax: %s\n", what); }

/* A symbolic link, a directory, a pipe or a device is refused. */
static int open_regular(const char *path, struct stat *status) {
    int file = open(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_NOCTTY | O_CLOEXEC);
    if (file < 0) return -1;
    if (fstat(file, status) != 0 || !S_ISREG(status->st_mode) || status->st_size < 0) {
        close(file);
        return -1;
    }
    return file;
}

/* Reads until the end of the file or until `limit` + 1 bytes, which tells a longer file apart. The
 * size from fstat is only a first guess: the file can change. Returns 0, -1 on a read error, and -2
 * when memory runs out. `limit` must be below SIZE_MAX - 1. */
static int read_up_to(int file, size_t size_hint, size_t limit, char **text, size_t *length) {
    size_t most = limit + 1;
    size_t capacity = size_hint < limit ? size_hint + 1 : most;
    size_t used = 0;
    char *buffer = malloc(capacity);
    if (buffer == NULL) return -2;
    for (;;) {
        if (used == capacity) {
            if (capacity == most) break;
            size_t next = capacity > most / 2 ? most : capacity * 2;
            char *grown = realloc(buffer, next);
            if (grown == NULL) {
                free(buffer);
                return -2;
            }
            buffer = grown;
            capacity = next;
        }
        ssize_t got = read(file, buffer + used, capacity - used);
        if (got == 0) break;
        if (got < 0) {
            if (errno == EINTR) continue;
            free(buffer);
            return -1;
        }
        used += (size_t)got;
    }
    *text = buffer;
    *length = used;
    return 0;
}

/* Fills everything but the id. Returns -1 only when memory runs out. */
static int load(const char *path, size_t max_bytes, struct input *input) {
    struct stat status;
    input->state = INPUT_UNREADABLE;
    input->text = NULL;
    input->bytes = 0;

    int file = open_regular(path, &status);
    if (file < 0) return 0;
    if ((uint64_t)status.st_size > (uint64_t)max_bytes) {
        input->state = INPUT_TOO_LARGE;
        input->bytes = (uint64_t)status.st_size;
        close(file);
        return 0;
    }

    char *text = NULL;
    size_t length = 0;
    int result = read_up_to(file, (size_t)status.st_size, max_bytes, &text, &length);
    close(file);
    if (result == -2) return -1;
    if (result != 0) return 0;

    input->bytes = (uint64_t)length;
    if (length > max_bytes) {
        input->state = INPUT_TOO_LARGE;
        free(text);
    } else {
        input->state = INPUT_READY;
        input->text = text;
    }
    return 0;
}

/* Decimal digits only: no sign, no blank, no overflow. */
static int parse_id(const char *text, size_t length, uint64_t *id) {
    uint64_t value = 0;
    if (length == 0) return -1;
    for (size_t i = 0; i < length; i++) {
        if (text[i] < '0' || text[i] > '9') return -1;
        uint64_t digit = (uint64_t)(text[i] - '0');
        if (value > (UINT64_MAX - digit) / 10) return -1;
        value = value * 10 + digit;
    }
    *id = value;
    return 0;
}

/* Cuts the list into lines in place and loads each file. */
static int load_lines(char *list, size_t length, size_t max_bytes, struct input_set *set) {
    size_t lines = 0;
    for (size_t i = 0; i < length; i++)
        if (list[i] == '\n') lines++;
    if (length > 0 && list[length - 1] != '\n') lines++;
    if (lines > MAX_FILES) {
        complain("the list names too many files");
        return -1;
    }
    if (lines == 0) return 0;

    set->items = calloc(lines, sizeof *set->items);
    if (set->items == NULL) {
        complain("out of memory");
        return -1;
    }

    char *line = list;
    char *end = list + length;
    while (line < end) {
        char *newline = memchr(line, '\n', (size_t)(end - line));
        char *stop = newline != NULL ? newline : end;
        *stop = '\0'; /* read_up_to left room for this after the last line */
        char *tab = memchr(line, '\t', (size_t)(stop - line));
        struct input *input = &set->items[set->count];
        if (tab == NULL || tab + 1 == stop || memchr(line, '\0', (size_t)(stop - line)) != NULL ||
            parse_id(line, (size_t)(tab - line), &input->id) != 0) {
            fprintf(stderr, "aleph-syntax: line %zu of the list is not <id> TAB <path>\n", set->count + 1);
            return -1;
        }
        if (load(tab + 1, max_bytes, input) != 0) {
            complain("out of memory");
            return -1;
        }
        set->count++;
        line = stop + 1;
    }
    return 0;
}

int input_read_list(const char *list_path, size_t max_bytes, struct input_set *set) {
    struct stat status;
    set->items = NULL;
    set->count = 0;

    int file = open_regular(list_path, &status);
    if (file < 0) {
        complain("the list cannot be opened");
        return -1;
    }
    char *list = NULL;
    size_t length = 0;
    int result = read_up_to(file, (size_t)status.st_size, MAX_LIST_BYTES, &list, &length);
    close(file);
    if (result != 0) {
        complain("the list cannot be read");
        return -1;
    }
    if (length > MAX_LIST_BYTES) {
        complain("the list is too long");
        free(list);
        return -1;
    }

    /* One byte more, for the terminator of a last line without a newline. */
    char *terminated = realloc(list, length + 1);
    if (terminated == NULL) {
        complain("out of memory");
        free(list);
        return -1;
    }
    terminated[length] = '\0';
    result = load_lines(terminated, length, max_bytes, set);
    free(terminated);
    if (result != 0) input_free(set);
    return result;
}

int input_read_one(const char *path, size_t max_bytes, struct input_set *set) {
    set->count = 0;
    set->items = calloc(1, sizeof *set->items);
    if (set->items == NULL || load(path, max_bytes, &set->items[0]) != 0) {
        complain("out of memory");
        input_free(set);
        return -1;
    }
    set->items[0].id = 1;
    set->count = 1;
    return 0;
}

void input_free(struct input_set *set) {
    for (size_t i = 0; i < set->count; i++) free(set->items[i].text);
    free(set->items);
    set->items = NULL;
    set->count = 0;
}

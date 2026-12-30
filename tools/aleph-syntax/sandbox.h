/* What the parser gives up once its input is in memory and before it parses any of it.
 * .claude/docs/syntax-format.md "The sandbox". */
#ifndef ALEPH_SYNTAX_SANDBOX_H
#define ALEPH_SYNTAX_SANDBOX_H

#include <stddef.h>
#include <stdint.h>

struct sandbox_limits {
    uint64_t memory_bytes; /* the most the process may map */
    uint64_t file_seconds; /* processor time for one file */
    size_t files;          /* how many files the run has */
};

/* No core file and no debugger, before the first file is read. Returns as `sandbox_enter` does. */
int sandbox_forbid_dumps(void);

/* Closes every descriptor above 2, lowers the resource limits and installs the system call filter.
 * There is no way back. Returns 0, or -1 after printing which step failed: then nothing may be
 * parsed. */
int sandbox_enter(const struct sandbox_limits *limits);

/* Starts the processor time of the next file. Returns 0, or -1 as above. */
int sandbox_file_budget(void);

#endif

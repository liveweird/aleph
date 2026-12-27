/* The system call filter and the resource limits. The filter lists what is allowed; anything else
 * ends the process at once with SIGSYS. Ending it, rather than failing the call, leaves a program
 * that has been taken over nothing to probe with. */
#define _GNU_SOURCE /* close_range */
#include "sandbox.h"

#include <assert.h>
#include <errno.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/syscall.h>
#include <time.h>
#include <unistd.h>

#if defined(__x86_64__)
#define THIS_ARCH AUDIT_ARCH_X86_64
#elif defined(__aarch64__)
#define THIS_ARCH AUDIT_ARCH_AARCH64
#else
#error "the filter is written for x86_64 and aarch64"
#endif

/* Set on x86_64 by the x32 way of calling, which otherwise passes for x86_64. */
#define X32_BIT 0x40000000u

#if defined(__has_feature)
#if __has_feature(address_sanitizer)
#define UNDER_ADDRESS_SANITIZER 1
#endif
#endif

#ifdef UNDER_ADDRESS_SANITIZER
/* The sanitizer's allocator maps at addresses it chose, and reserves more than it uses. */
#define MAPPING_EXTRAS (MAP_FIXED | MAP_NORESERVE)
#else
#define MAPPING_EXTRAS 0
#endif

/* Processor time the run may use beyond its files' shares, for the header and the clean-up. */
#define SPARE_SECONDS 30u

static uint64_t file_seconds;
static rlim_t most_seconds;

#define LOAD(field) BPF_STMT(BPF_LD | BPF_W | BPF_ABS, (uint32_t)offsetof(struct seccomp_data, field))
/* Both architectures are little-endian, so an argument's low half comes first. */
#define LOAD_ARGUMENT(n) LOAD(args[n])
#define EQUAL(value, yes, no) BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, (uint32_t)(value), yes, no)
#define AND(mask) BPF_STMT(BPF_ALU | BPF_AND | BPF_K, (uint32_t)(mask))
#define ALLOW BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW)
#define KILL BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS)
/* One system call, whatever its arguments. */
#define ALLOW_CALL(number) EQUAL(number, 0, 1), ALLOW

/* The C library's own version of this, which tree-sitter's assertions reach, reads /proc/self/maps
 * before it prints. This one needs no file, so an assertion ends as SIGABRT inside the sandbox. */
void __assert_fail(const char *assertion, const char *file, unsigned int line, const char *function) {
    (void)function;
    fprintf(stderr, "aleph-syntax: assertion failed at %s:%u: %s\n", file, line, assertion);
    abort();
}

static int failed(const char *step) {
    /* The number, not its text: the text may need a message file, and none can be opened any more. */
    fprintf(stderr, "aleph-syntax: the sandbox cannot %s (errno %d)\n", step, errno);
    return -1;
}

static int install_filter(void) {
    struct sock_filter rules[] = {
        /* A call made the 32-bit way has another architecture, and other numbers. */
        LOAD(arch),
        EQUAL(THIS_ARCH, 1, 0),
        KILL,
        LOAD(nr),
#if defined(__x86_64__)
        BPF_JUMP(BPF_JMP | BPF_JGE | BPF_K, X32_BIT, 0, 1),
        KILL,
#endif
        /* Output, to standard output and standard error only. */
        EQUAL(SYS_write, 0, 5),
        LOAD_ARGUMENT(0),
        EQUAL(STDOUT_FILENO, 2, 0),
        EQUAL(STDERR_FILENO, 1, 0),
        KILL,
        ALLOW,
        /* The C library reports a corrupted heap or stack this way before it aborts. */
        EQUAL(SYS_writev, 0, 4),
        LOAD_ARGUMENT(0),
        EQUAL(STDERR_FILENO, 1, 0),
        KILL,
        ALLOW,
        /* Memory: private, anonymous and never executable. No call can make it executable later. No other
         * flag, so that no mapping lands on an address the caller chose, grows by itself or comes from
         * the huge pages. */
        EQUAL(SYS_mmap, 0, 8),
        LOAD_ARGUMENT(2),
        AND(PROT_EXEC),
        EQUAL(0, 0, 4),
        LOAD_ARGUMENT(3),
        AND(~MAPPING_EXTRAS),
        EQUAL(MAP_PRIVATE | MAP_ANONYMOUS, 0, 1),
        ALLOW,
        KILL,
        ALLOW_CALL(SYS_brk),
        /* To grow a block, moving it if it must, never to an address the caller chose. */
        EQUAL(SYS_mremap, 0, 4),
        LOAD_ARGUMENT(3),
        EQUAL(MREMAP_MAYMOVE, 0, 1),
        ALLOW,
        KILL,
        ALLOW_CALL(SYS_munmap),
#ifdef UNDER_ADDRESS_SANITIZER
        /* The sanitizer's allocator gives pages back with it. */
        ALLOW_CALL(SYS_madvise),
#else
        /* The C library's allocator says of its heap that huge pages are welcome (glibc 2.43 on arm64).
         * It is a hint about pages this process has already. No other advice. */
        EQUAL(SYS_madvise, 0, 4),
        LOAD_ARGUMENT(2),
        EQUAL(MADV_HUGEPAGE, 0, 1),
        ALLOW,
        KILL,
#endif
        /* The deadlines: the monotonic clock and this process's processor time, no other clock. */
        EQUAL(SYS_clock_gettime, 0, 5),
        LOAD_ARGUMENT(0),
        EQUAL(CLOCK_MONOTONIC, 1, 0),
        EQUAL(CLOCK_PROCESS_CPUTIME_ID, 0, 1),
        ALLOW,
        KILL,
        /* The processor time of the next file: this process's own CPU limit and nothing else. The
         * hard limit cannot be raised again without a capability. */
        EQUAL(SYS_prlimit64, 0, 6),
        LOAD_ARGUMENT(0),
        EQUAL(0, 0, 3),
        LOAD_ARGUMENT(1),
        EQUAL(RLIMIT_CPU, 0, 1),
        ALLOW,
        KILL,
        /* abort(), so that running out of memory ends as SIGABRT: signals to itself only. */
        EQUAL(SYS_tgkill, 0, 4),
        LOAD_ARGUMENT(0),
        EQUAL(getpid(), 0, 1),
        ALLOW,
        KILL,
        ALLOW_CALL(SYS_getpid),
        ALLOW_CALL(SYS_gettid),
        ALLOW_CALL(SYS_rt_sigprocmask),
        ALLOW_CALL(SYS_rt_sigaction),
        /* The end. */
        ALLOW_CALL(SYS_exit),
        ALLOW_CALL(SYS_exit_group),
        KILL,
    };
    struct sock_fprog program = {.len = (unsigned short)(sizeof rules / sizeof rules[0]), .filter = rules};
    if (prctl(PR_SET_NO_NEW_PRIVS, 1L, 0L, 0L, 0L) != 0) return failed("forbid new privileges");
    if (prctl(PR_SET_SECCOMP, (long)SECCOMP_MODE_FILTER, &program, 0L, 0L) != 0) return failed("filter system calls");
    return 0;
}

/* Sets both limits to `value`, or to an inherited hard limit that is lower. An inherited soft limit
 * below that is raised to it. */
static int lower(__rlimit_resource_t resource, rlim_t value, const char *step) {
    struct rlimit limit;
    if (getrlimit(resource, &limit) != 0) return failed(step);
    if (limit.rlim_max == RLIM_INFINITY || limit.rlim_max > value) limit.rlim_max = value;
    limit.rlim_cur = limit.rlim_max;
    if (setrlimit(resource, &limit) != 0) return failed(step);
    return 0;
}

/* A signal that whoever started the program ignores or blocks stays so across exec, and the limit
 * on processor time speaks by signal. */
static int restore_signals(void) {
    sigset_t none;
    if (signal(SIGXCPU, SIG_DFL) == SIG_ERR) return failed("restore its signals");
    if (sigemptyset(&none) != 0 || sigprocmask(SIG_SETMASK, &none, NULL) != 0) return failed("restore its signals");
    return 0;
}

static uint64_t used_seconds(void) {
    struct timespec time;
    if (clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &time) != 0) return 0;
    return (uint64_t)time.tv_sec + 1u;
}

int sandbox_file_budget(void) {
    struct rlimit limit = {.rlim_cur = (rlim_t)(used_seconds() + file_seconds), .rlim_max = most_seconds};
    if (limit.rlim_cur > limit.rlim_max) limit.rlim_cur = limit.rlim_max;
    if (setrlimit(RLIMIT_CPU, &limit) != 0) return failed("limit the processor time");
    return 0;
}

int sandbox_enter(const struct sandbox_limits *limits) {
    /* Whatever the starting process left open. */
    if (close_range(3, ~0U, 0) != 0) return failed("close inherited descriptors");
    if (restore_signals() != 0) return -1;

    /* The allocator sets itself up on its first use, and asks the kernel for random bytes then: let
     * that happen now, not on some first use behind the filter. */
    void *volatile first_use = malloc(1);
    free(first_use);

    /* No core file and no debugger: the memory holds the source code of somebody's repository. */
    if (prctl(PR_SET_DUMPABLE, 0L, 0L, 0L, 0L) != 0) return failed("forbid core dumps");
    if (lower(RLIMIT_CORE, 0, "forbid core dumps") != 0) return -1;
    if (lower(RLIMIT_NPROC, 0, "forbid new processes") != 0) return -1;
#ifndef UNDER_ADDRESS_SANITIZER
    /* Not under the sanitizer, whose own mappings are terabytes. */
    if (lower(RLIMIT_AS, (rlim_t)limits->memory_bytes, "limit the memory") != 0) return -1;
#endif

    file_seconds = limits->file_seconds;
    rlim_t all = (rlim_t)(used_seconds() + file_seconds * (uint64_t)limits->files + SPARE_SECONDS);
    if (lower(RLIMIT_CPU, all, "limit the processor time") != 0) return -1;
    struct rlimit cpu;
    if (getrlimit(RLIMIT_CPU, &cpu) != 0) return failed("limit the processor time");
    most_seconds = cpu.rlim_max;
    if (sandbox_file_budget() != 0) return -1;

    return install_filter();
}

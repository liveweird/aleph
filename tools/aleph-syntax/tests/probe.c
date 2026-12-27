/* A test program: enters the parser's sandbox, with the object file the parser is linked from, and
 * then tries one thing. `probe NAME`. It exits 10 when the call came back and worked, 11 when it
 * came back with an error; a call the filter does not allow never comes back. */
#define _GNU_SOURCE
#include <assert.h>
#include <fcntl.h>
#include <linux/io_uring.h>
#include <linux/sched.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/ptrace.h>
#include <sys/resource.h>
#include <sys/socket.h>
#include <sys/syscall.h>
#include <sys/uio.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

#include "sandbox.h"

static int came_back(long result) { return result < 0 ? 11 : 10; }

static int child_or_parent(long result) {
    if (result == 0) _exit(0);
    return came_back(result);
}

/* Each of these ends the process the way a fault in the parser would. */
static void crash(const char *how) {
    if (strcmp(how, "abort") == 0) abort();
    if (strcmp(how, "assert") == 0) assert(strcmp(how, "assert") != 0);
    if (strcmp(how, "heap") == 0) {
        char *volatile block = malloc(32);
        free(block);
        free(block); /* NOLINT: the corrupted heap is the point */
    }
    if (strcmp(how, "stack") == 0) {
        char buffer[16];
        volatile size_t length = 64;
        volatile char *volatile at = buffer;
        for (size_t i = 0; i < length; i++) at[i] = 1;
    }
}

static int attempt(const char *name) {
    static char argument0[] = "sh", argument1[] = "-c", argument2[] = "exit 10";
    static char *const arguments[] = {argument0, argument1, argument2, NULL};
    static char *const nothing[] = {NULL};

    if (strcmp(name, "write") == 0) return write(STDOUT_FILENO, "ok\n", 3) == 3 ? 0 : 1;
    if (strcmp(name, "open") == 0) return came_back(syscall(SYS_openat, AT_FDCWD, "/etc/passwd", O_RDONLY));
    if (strcmp(name, "socket") == 0) return came_back(syscall(SYS_socket, AF_INET, SOCK_STREAM, 0));
    if (strcmp(name, "exec") == 0) return came_back(syscall(SYS_execve, "/bin/sh", arguments, nothing));
    if (strcmp(name, "fork") == 0) return child_or_parent(fork());
    if (strcmp(name, "clone3") == 0) {
        struct clone_args clone = {.exit_signal = SIGCHLD};
        return child_or_parent(syscall(SYS_clone3, &clone, sizeof clone));
    }
    if (strcmp(name, "ptrace") == 0) return came_back(syscall(SYS_ptrace, PTRACE_TRACEME, 0, NULL, NULL));
    if (strcmp(name, "io_uring") == 0) {
        struct io_uring_params parameters = {0};
        return came_back(syscall(SYS_io_uring_setup, 4, &parameters));
    }
    if (strcmp(name, "kill") == 0) return came_back(syscall(SYS_kill, getppid(), 0));
    if (strcmp(name, "tgkill") == 0) return came_back(syscall(SYS_tgkill, 1, 1, 0));
    if (strcmp(name, "write-stdin") == 0) return came_back(syscall(SYS_write, STDIN_FILENO, "x", 1));
    if (strcmp(name, "mmap-executable") == 0)
        return mmap(NULL, 4096, PROT_READ | PROT_WRITE | PROT_EXEC, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0) == MAP_FAILED ? 11 : 10;
    if (strcmp(name, "mmap-shared") == 0)
        return mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0) == MAP_FAILED ? 11 : 10;
    if (strcmp(name, "mmap-growing") == 0)
        return mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_GROWSDOWN, -1, 0) == MAP_FAILED ? 11 : 10;
    if (strcmp(name, "mmap-fixed") == 0 || strcmp(name, "mremap-fixed") == 0 || strcmp(name, "mremap-still") == 0) {
        void *first = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
        void *second = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
        if (first == MAP_FAILED || second == MAP_FAILED) return 2;
        if (strcmp(name, "mmap-fixed") == 0)
            return mmap(first, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_FIXED, -1, 0) == MAP_FAILED ? 11 : 10;
        if (strcmp(name, "mremap-fixed") == 0)
            return came_back(syscall(SYS_mremap, first, 4096, 4096, MREMAP_MAYMOVE | MREMAP_FIXED, second));
        return came_back(syscall(SYS_mremap, first, 4096, 4096, 0));
    }
    if (strcmp(name, "mmap-noreserve") == 0)
        return mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_NORESERVE, -1, 0) == MAP_FAILED ? 11 : 10;
    if (strcmp(name, "writev-stdout") == 0) {
        static char text[] = "x";
        struct iovec piece = {.iov_base = text, .iov_len = 1};
        return came_back(syscall(SYS_writev, STDOUT_FILENO, &piece, 1));
    }
    if (strcmp(name, "clock-realtime") == 0) {
        struct timespec time;
        return came_back(syscall(SYS_clock_gettime, CLOCK_REALTIME, &time));
    }
    /* The two clocks the filter allows, asked for without the vDSO. */
    if (strcmp(name, "clocks") == 0) {
        struct timespec time;
        return syscall(SYS_clock_gettime, CLOCK_MONOTONIC, &time) == 0 &&
                       syscall(SYS_clock_gettime, CLOCK_PROCESS_CPUTIME_ID, &time) == 0
                   ? 0
                   : 1;
    }
    if (strcmp(name, "madvise-other") == 0 || strcmp(name, "huge-pages") == 0) {
        void *block = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
        if (block == MAP_FAILED) return 2;
        if (strcmp(name, "madvise-other") == 0) return came_back(syscall(SYS_madvise, block, 4096, MADV_DONTNEED));
        /* A kernel without huge pages refuses the hint, and the C library does not mind. */
        (void)syscall(SYS_madvise, block, 4096, MADV_HUGEPAGE);
        return 0;
    }
    /* Growing a large block, which the C library does with mremap. */
    if (strcmp(name, "grow") == 0) {
        char *volatile block = malloc((size_t)1024 * 1024);
        if (block == NULL) return 1;
        block = realloc(block, (size_t)64 * 1024 * 1024);
        return block == NULL ? 1 : 0;
    }
    /* A parser that was taken over may raise its processor time only up to the hard limit, and may
     * ignore the signal of the soft one. */
    if (strcmp(name, "cpu-raise") == 0) {
        struct rlimit limit = {.rlim_cur = RLIM_INFINITY, .rlim_max = RLIM_INFINITY};
        return came_back(setrlimit(RLIMIT_CPU, &limit));
    }
    if (strcmp(name, "cpu-hard") == 0) {
        if (signal(SIGXCPU, SIG_IGN) == SIG_ERR) return 1;
        for (volatile unsigned long i = 0;; i++) {
        }
    }
    if (strcmp(name, "mprotect") == 0) {
        void *page = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
        return came_back(syscall(SYS_mprotect, page, 4096, PROT_READ | PROT_EXEC));
    }
    if (strcmp(name, "rlimit-other") == 0) {
        struct rlimit limit;
        return came_back(syscall(SYS_prlimit64, 0, RLIMIT_AS, NULL, &limit));
    }
    if (strcmp(name, "rlimit-process") == 0) {
        struct rlimit limit;
        return came_back(syscall(SYS_prlimit64, getppid(), RLIMIT_CPU, NULL, &limit));
    }
#if defined(__x86_64__)
    if (strcmp(name, "x32") == 0) return came_back(syscall(0x40000000L | SYS_write, STDOUT_FILENO, "", 0));
    if (strcmp(name, "int80") == 0) {
        /* 13 is time() in the 32-bit numbering, here with nowhere to store it, and rt_sigaction in the
         * 64-bit one, which the filter allows: only the check of the architecture stops this. */
        long result = 13;
        __asm__ volatile("int $0x80" : "+a"(result) : "b"(0L) : "memory");
        return came_back(result);
    }
#endif
    /* More than the limit, asked for while most of it is still free: the C library then looks for
     * memory elsewhere, which must not take a call the filter refuses. */
    if (strcmp(name, "too-much") == 0) {
        void *volatile block = malloc((size_t)600 * 1024 * 1024);
        return block == NULL ? 11 : 10;
    }
    if (strcmp(name, "cpu") == 0) {
        for (volatile unsigned long i = 0;; i++) {
        }
    }
    crash(name);
    fprintf(stderr, "probe: unknown or ineffective: %s\n", name);
    return 2;
}

int main(int argc, char **argv) {
    if (argc != 2) return 2;
    struct sandbox_limits limits = {.memory_bytes = UINT64_C(512) * 1024 * 1024, .file_seconds = 1, .files = 1};
    if (sandbox_enter(&limits) != 0) return 3;
    return attempt(argv[1]);
}

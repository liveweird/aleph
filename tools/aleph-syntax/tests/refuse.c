/* A test program: `refuse STEP PROGRAM ARGUMENT...` makes the kernel answer EPERM to the call one
 * sandbox step needs, then runs the program, which must give up. */
#define _GNU_SOURCE
#include <errno.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/syscall.h>
#include <unistd.h>

#define LOAD(field) BPF_STMT(BPF_LD | BPF_W | BPF_ABS, (unsigned)offsetof(struct seccomp_data, field))
#define EQUAL(value, yes, no) BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, (unsigned)(value), yes, no)
#define ALLOW BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW)
#define REFUSE BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ERRNO | EPERM)

int main(int argc, char **argv) {
    static const struct {
        const char *step;
        long call;
        int option; /* for prctl, the only one refused; otherwise -1 */
    } steps[] = {
        {"descriptors", SYS_close_range, -1},
        {"limits", SYS_prlimit64, -1},
        {"core-dumps", SYS_prctl, PR_SET_DUMPABLE},
        {"new-privileges", SYS_prctl, PR_SET_NO_NEW_PRIVS},
        {"filter", SYS_prctl, PR_SET_SECCOMP},
    };
    if (argc < 3) return 2;
    for (size_t i = 0; i < sizeof steps / sizeof steps[0]; i++) {
        if (strcmp(argv[1], steps[i].step) != 0) continue;
        struct sock_filter rules[] = {
            LOAD(nr),
            EQUAL(steps[i].call, 0, 3),
            LOAD(args[0]),
            EQUAL(steps[i].option, 0, steps[i].option < 0 ? 0 : 1),
            REFUSE,
            ALLOW,
        };
        /* Any argument: the refusal does not look at it. */
        if (steps[i].option < 0) rules[3] = (struct sock_filter)BPF_STMT(BPF_JMP | BPF_JA, 0);
        struct sock_fprog program = {.len = sizeof rules / sizeof rules[0], .filter = rules};
        if (prctl(PR_SET_NO_NEW_PRIVS, 1L, 0L, 0L, 0L) != 0 ||
            prctl(PR_SET_SECCOMP, (long)SECCOMP_MODE_FILTER, &program, 0L, 0L) != 0) {
            perror("refuse");
            return 2;
        }
        execv(argv[2], argv + 2);
        perror("refuse");
        return 2;
    }
    fprintf(stderr, "refuse: unknown step %s\n", argv[1]);
    return 2;
}

/* No sandbox at all. Linked only into the test builds that prove the sandbox checks notice its
 * absence, and into the sanitizer build that looks for leaks, which needs ptrace. */
#include "sandbox.h"

int sandbox_forbid_dumps(void) { return 0; }

int sandbox_enter(const struct sandbox_limits *limits) {
    (void)limits;
    return 0;
}

int sandbox_file_budget(void) { return 0; }

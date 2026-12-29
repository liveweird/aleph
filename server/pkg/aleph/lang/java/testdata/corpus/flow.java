// Constructs of a flow, counted by hand. Above each declaration: its cognitive complexity, its cyclomatic
// complexity and its depth, and where a passed function has a part, the points inside one. Beside a line:
// what it adds, as `cognitive; +cyclomatic`. The numbers come from the rules, never from what Aleph says.
package shop.flow;

class Account {
    // 7, 6, 2
    int discount(int[] items, boolean member) {
        int total = 0;
        for (int price : items) {                   // loop at level 0: 1; +1
            if (price > 100 && member) {            // branch at level 1: 2; +1. A run of &&: 1; +1
                total += 10;
            } else if (price > 50) {                // alternative: 1; +1
                total += 5;
            } else {                                // otherwise: 1
                total += 1;
            }
        }
        return switch (total) {                     // switch at level 0: 1
            case 20 -> 20;                          // case: +1
            default -> total;
        };
    }

    // 4, 4, 1: a chain of else-if stays flat, with a label before an `if` of it
    int grade(int score) {
        if (score > 90) return 1;                   // 1; +1
        else if (score > 70) return 2;              // 1; +1
        else inner: if (score > 50) return 3;       // 1; +1
        else return 4;                              // 1
        return 0;
    }

    // 4, 3, 2: braces make it an else with an if inside, not an else-if
    int braced(boolean a, boolean b) {
        if (a) {                                    // 1; +1
            return 1;
        } else {                                    // 1
            if (b) return 2;                        // branch at level 1: 2; +1
        }
        return 3;
    }

    // 4, 3, 2: an else that runs a loop keeps the loop
    int otherwise(boolean a, int n) {
        if (a) n++;                                 // 1; +1
        else while (n > 0) n--;                     // otherwise: 1. Loop at level 1: 2; +1
        return n;
    }

    // 11, 17, 0
    boolean mixed(boolean a, boolean b, boolean c, boolean d) {
        boolean plain = a && b && c;                // one run: 1; +2
        boolean same = a && (b && c);               // parentheses end no run: 1; +2
        boolean turns = a && (b || c) && d;         // &&, ||, &&: 3; +3
        boolean pairs = a && b || c && d;           // &&, ||, &&: 3; +3
        boolean apart = a || !(b || c);             // a negation has runs of its own: 2; +2
        return plain || same || turns || pairs || apart; // 1; +4
    }

    // 6, 6, 2
    int pick(int a, int b) {
        int low = a < b ? a : b;                    // branch at level 0: 1; +1
        if (low > 0) {                              // 1; +1
            return low > 1 ? 2 : 3;                 // branch at level 1: 2; +1
        }
        return (a > 0 && b > 0) ? 1 : 0;            // branch at level 0: 1; +1. A run: 1; +1
    }

    // 6, 8, 2: one case per rule or group, and none for default alone. A label that falls through to the
    // next is a group of its own
    int route(int kind, Object thing) {
        switch (kind) {                             // switch at level 0: 1
            case 1:                                 // +1
            case 2:                                 // +1
                return 1;
            case 3, 4:                              // +1
                if (kind > 3) return 2;             // branch at level 1: 2; +1
                break;
            default:
                if (kind < 0) return 3;             // branch at level 1: 2; +1
        }
        return switch (thing) {                     // switch at level 0: 1
            case String s when s.isEmpty() -> 0;    // +1
            case null, default -> 1;                // +1
        };
    }

    // 15, 7, 3
    int seek(int[][] grid, int wanted) {
        int found = -1;
        rows:
        for (int i = 0; i < grid.length; i++) {     // loop at level 0: 1; +1
            int j = 0;
            while (j < grid[i].length) {            // loop at level 1: 2; +1
                if (grid[i][j] == wanted) {         // branch at level 2: 3; +1
                    found = i;
                    break rows;                     // jump: 1
                }
                if (grid[i][j] < 0) continue rows;  // branch at level 2: 3; +1. Jump: 1
                if (grid[i][j] == 0) break;         // branch at level 2: 3; +1. No jump
                j++;
            }
        }
        do found++; while (found < 0);              // loop at level 0: 1; +1
        return found;
    }

    // 5, 5, 2: one handler for each catch, nothing for try, finally, resources, synchronized or assert
    int load(AutoCloseable source, Object lock) {
        synchronized (lock) {
            assert lock != null;
        }
        try (source) {
            return 1;
        } catch (IllegalStateException e) {         // handler: 1; +1
            return 2;
        } catch (RuntimeException | Error e) {      // 1; +1
            return 3;
        } catch (Exception e) {                     // 1; +1
            return lock instanceof String ? 4 : 5;  // branch at level 1
        } finally {
            lock.notify();
        }
    }

    // 9, 6, 3, 8: a lambda adds nothing and deepens what it holds
    void lambdas(java.util.List<Integer> all, boolean on) {
        if (on) {                                   // 1; +1
            all.forEach(x -> {
                if (x > 0) on();                    // branch at level 2, passed: 3; +1
            });
        }
        all.removeIf(x -> x > 0 ? x > 1 : false);   // branch at level 1, passed: 2; +1
        all.replaceAll(x -> {
            for (;;) {                              // loop at level 1, passed: 2; +1
                return x;
            }
        });
        all.sort(null);
        Runnable quiet = () -> {
        };
        all.stream().filter(x -> x > 0 && on);      // a run, passed: 1; +1
        on();
    }

    // 1, 2, 1
    void outer(java.util.List<Integer> all) {
        Runnable task = new Runnable() {
            // 2, 3, 1
            public void run() {
                for (int i = 0; i < 1; i++) {       // 1; +1
                }
                while (false) {                     // 1; +1
                }
            }
        };
        if (all.isEmpty()) task.run();              // 1; +1
    }

    // chosen 1, 2, 1; other 2, 3, 1
    int chosen = Math.random() > 0.5 ? 1 : 0, other = Math.random() > 0.5 || false ? 1 : 0;

    // 1, 2, 1
    static {
        if (Math.random() > 0) {                    // 1; +1
        }
    }

    void on() {
    }
}

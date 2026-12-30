package sample;

class Control {
    int sum(int[] values, int limit) {
        int total = 0;
        outer:
        for (int i = 0; i < values.length; i++) {
            for (int value : values) {
                if (value > limit && value > 0 || value == -1) {
                    continue outer;
                } else if (value == 0) {
                    break;
                } else {
                    total += value;
                }
            }
        }
        while (total > limit) {
            total--;
        }
        do {
            total++;
        } while (total < 0);
        switch (total) {
            case 0, 1:
                return 0;
            case 2: {
                break;
            }
            default:
                total = -total;
        }
        synchronized (this) {
            assert total >= 0 : "negative";
        }
        try (var in = open(); var out = open()) {
            total += in.read() > 0 ? 1 : 2;
        } catch (IllegalStateException | IllegalArgumentException e) {
            throw e;
        } finally {
            total = +total;
        }
        return switch (total) {
            case 3 -> 1;
            case 4 -> {
                yield 2;
            }
            default -> throw new IllegalStateException();
        };
    }
}

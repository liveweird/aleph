package sample;

import java.util.*;

class Generics<K extends Comparable<? super K>, V> {
    Map<K, List<Map<K, V>>> nested = new HashMap<>();
    Map.Entry<K, V>[] entries;

    <T extends Number & Comparable<T>> T largest(Collection<? extends T> all) {
        return Collections.<T>max(all);
    }

    void compare(int a, int b) {
        boolean less = a < b;
        int shifted = a >>> 2 >> 1 << 3;
        Object cast = (Comparable<K> & java.io.Serializable) null;
        if (cast instanceof List<?> list && !list.isEmpty()) {
            list.size();
        }
        Generics<String, Integer>.Inner inner = null;
    }

    class Inner {
    }
}

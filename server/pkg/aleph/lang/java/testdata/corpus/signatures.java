package shop;

import java.util.List;
import java.util.Map;

class Signatures<K, V extends Number & Comparable<V>> {
    int[] ids;
    int rows[][];

    Signatures() {
    }

    <T> Signatures(T seed, K key) {
    }

    void send(String text) {
    }

    void send(String text, int times) {
    }

    void send(String... texts) {
    }

    int sum(int[] values) {
        return 0;
    }

    int sum(int first, int more[]) {
        return 0;
    }

    int[] ends()[] {
        return null;
    }

    <T extends Comparable<T>> T largest(List<? extends T> all) {
        return null;
    }

    void take(@Deprecated final String path, java.util.@Deprecated List<String> all, Map<K, ? super V> into) {
    }

    void receive(Signatures<K, V> this, int count) {
    }

    Map.Entry<K, V>[] entries(Class<?>... kinds) throws Exception {
        return null;
    }
}

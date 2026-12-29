// A chain of fifty calls with a function in each, and fifty functions inside one another, each handed
// what the one around it holds. Binding stays within its steps. A nest of fifty functions passed to
// the repository's own method is deeper than a type is followed; a nest of ten is not.
package shop.deep;

import java.util.List;

interface Visit<T> {
    void visit(T item);
}

class Leaf {
    void ship() {
    }

    Leaf next() {
        return this;
    }

    List<Leaf> parts() {
        return null;
    }

    void each(Visit<Leaf> visit) {
    }
}

class Deep {
    void chain(List<Leaf> list) {
        list.stream()
            .map(a0 -> a0.next())
            .map(a1 -> a1.next())
            .map(a2 -> a2.next())
            .map(a3 -> a3.next())
            .map(a4 -> a4.next())
            .map(a5 -> a5.next())
            .map(a6 -> a6.next())
            .map(a7 -> a7.next())
            .map(a8 -> a8.next())
            .map(a9 -> a9.next())
            .map(a10 -> a10.next())
            .map(a11 -> a11.next())
            .map(a12 -> a12.next())
            .map(a13 -> a13.next())
            .map(a14 -> a14.next())
            .map(a15 -> a15.next())
            .map(a16 -> a16.next())
            .map(a17 -> a17.next())
            .map(a18 -> a18.next())
            .map(a19 -> a19.next())
            .map(a20 -> a20.next())
            .map(a21 -> a21.next())
            .map(a22 -> a22.next())
            .map(a23 -> a23.next())
            .map(a24 -> a24.next())
            .map(a25 -> a25.next())
            .map(a26 -> a26.next())
            .map(a27 -> a27.next())
            .map(a28 -> a28.next())
            .map(a29 -> a29.next())
            .map(a30 -> a30.next())
            .map(a31 -> a31.next())
            .map(a32 -> a32.next())
            .map(a33 -> a33.next())
            .map(a34 -> a34.next())
            .map(a35 -> a35.next())
            .map(a36 -> a36.next())
            .map(a37 -> a37.next())
            .map(a38 -> a38.next())
            .map(a39 -> a39.next())
            .map(a40 -> a40.next())
            .map(a41 -> a41.next())
            .map(a42 -> a42.next())
            .map(a43 -> a43.next())
            .map(a44 -> a44.next())
            .map(a45 -> a45.next())
            .map(a46 -> a46.next())
            .map(a47 -> a47.next())
            .map(a48 -> a48.next())
            .map(a49 -> a49.next())
            .forEach(last -> last.ship());
    }

    void nested(List<Leaf> list) {
        list.forEach(b0 ->
        b0.parts().forEach(b1 ->
        b1.parts().forEach(b2 ->
        b2.parts().forEach(b3 ->
        b3.parts().forEach(b4 ->
        b4.parts().forEach(b5 ->
        b5.parts().forEach(b6 ->
        b6.parts().forEach(b7 ->
        b7.parts().forEach(b8 ->
        b8.parts().forEach(b9 ->
        b9.parts().forEach(b10 ->
        b10.parts().forEach(b11 ->
        b11.parts().forEach(b12 ->
        b12.parts().forEach(b13 ->
        b13.parts().forEach(b14 ->
        b14.parts().forEach(b15 ->
        b15.parts().forEach(b16 ->
        b16.parts().forEach(b17 ->
        b17.parts().forEach(b18 ->
        b18.parts().forEach(b19 ->
        b19.parts().forEach(b20 ->
        b20.parts().forEach(b21 ->
        b21.parts().forEach(b22 ->
        b22.parts().forEach(b23 ->
        b23.parts().forEach(b24 ->
        b24.parts().forEach(b25 ->
        b25.parts().forEach(b26 ->
        b26.parts().forEach(b27 ->
        b27.parts().forEach(b28 ->
        b28.parts().forEach(b29 ->
        b29.parts().forEach(b30 ->
        b30.parts().forEach(b31 ->
        b31.parts().forEach(b32 ->
        b32.parts().forEach(b33 ->
        b33.parts().forEach(b34 ->
        b34.parts().forEach(b35 ->
        b35.parts().forEach(b36 ->
        b36.parts().forEach(b37 ->
        b37.parts().forEach(b38 ->
        b38.parts().forEach(b39 ->
        b39.parts().forEach(b40 ->
        b40.parts().forEach(b41 ->
        b41.parts().forEach(b42 ->
        b42.parts().forEach(b43 ->
        b43.parts().forEach(b44 ->
        b44.parts().forEach(b45 ->
        b45.parts().forEach(b46 ->
        b46.parts().forEach(b47 ->
        b47.parts().forEach(b48 ->
        b48.parts().forEach(b49 ->
        b49.ship()))))))))))))))))))))))))))))))))))))))))))))))))));
    }

    void contracts(Leaf leaf) {
        leaf.each(c0 ->
        c0.each(c1 ->
        c1.each(c2 ->
        c2.each(c3 ->
        c3.each(c4 ->
        c4.each(c5 ->
        c5.each(c6 ->
        c6.each(c7 ->
        c7.each(c8 ->
        c8.each(c9 ->
        c9.each(c10 ->
        c10.each(c11 ->
        c11.each(c12 ->
        c12.each(c13 ->
        c13.each(c14 ->
        c14.each(c15 ->
        c15.each(c16 ->
        c16.each(c17 ->
        c17.each(c18 ->
        c18.each(c19 ->
        c19.each(c20 ->
        c20.each(c21 ->
        c21.each(c22 ->
        c22.each(c23 ->
        c23.each(c24 ->
        c24.each(c25 ->
        c25.each(c26 ->
        c26.each(c27 ->
        c27.each(c28 ->
        c28.each(c29 ->
        c29.each(c30 ->
        c30.each(c31 ->
        c31.each(c32 ->
        c32.each(c33 ->
        c33.each(c34 ->
        c34.each(c35 ->
        c35.each(c36 ->
        c36.each(c37 ->
        c37.each(c38 ->
        c38.each(c39 ->
        c39.each(c40 ->
        c40.each(c41 ->
        c41.each(c42 ->
        c42.each(c43 ->
        c43.each(c44 ->
        c44.each(c45 ->
        c45.each(c46 ->
        c46.each(c47 ->
        c47.each(c48 ->
        c48.each(c49 ->
        c49.ship()))))))))))))))))))))))))))))))))))))))))))))))))));
    }

    void few(Leaf leaf) {
        leaf.each(d0 ->
        d0.each(d1 ->
        d1.each(d2 ->
        d2.each(d3 ->
        d3.each(d4 ->
        d4.each(d5 ->
        d5.each(d6 ->
        d6.each(d7 ->
        d7.each(d8 ->
        d8.each(d9 ->
        d9.next().ship()))))))))));
    }
}

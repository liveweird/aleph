// What a type of another package may be asked for, and what only a type below it may.
package shop.far;

public class exact_far {
    public static class Base {
        protected int count;
        public Object size;

        protected Base(String text) {}

        public Base(Object any) {}

        public Long getId() {
            return null;
        }

        protected void add(String text) {}

        public void add(Object any) {}

        protected static void make(String text) {}

        protected void only() {}
    }
}

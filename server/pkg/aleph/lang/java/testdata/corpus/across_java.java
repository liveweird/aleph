// What Java writes of what Kotlin declares, one line for each way the two differ.
package shop.across;

import static shop.across.FacadeKt.topLevel;

class FromJava {
    void run(Order order, Status status) {
        FacadeKt.topLevel(1);
        topLevel(2);
        FacadeKt.extended(order, "a");
        order.getName();
        order.setName("b");
        order.isOpen();
        order.setOpen(true);
        FacadeKt.getLimit();
        String bare = Order.LIMIT;
        Registry.INSTANCE.add(order);
        Registry.add(order);
        Order.Companion.create();
        Order.create();
        Order made = new Order("a");
        order.copy("b");
        order.component1();
        order.send(value -> {
        });
        order.listen(order::handle);
        Status open = Status.OPEN;
        Status.valueOf("OPEN").ordinal();
        order.hidden();
    }
}

// What a name means where it is one that Lombok writes, from another file.
package shop.made;

import java.util.stream.Stream;

class Desk extends Parcel {
    void run(Parcel parcel, Price price) {
        parcel.getId();
        parcel.setLabel("new");
        parcel.getLabel();
        parcel.getNote();
        parcel.getNote(1);
        parcel.isSealed();
        parcel.setHeld(true);
        parcel.getDepot();
        getDepot();
        super.getId();
        parcel.withOwner("you").getSizes();
        parcel.getHistory().size();
        parcel.toString();
        // javac refuses getCount here and Courier.log below: no static field gets a getter, `log` is private.
        parcel.getCount();
        price.getAmount();
        price.withNet(true).getCurrency();
        Courier.log.info("no");
        Speed.FAST.getLevel();
        parcel.getId().length();
    }

    @Override
    public String getId() {
        return "desk";
    }
}

class Outlet {
    void run(Desk desk, Slot slot, Note note, Order order, Pair pair) {
        desk.getId();
        desk.getLabel();
        desk.getOwner();
        slot.getRow();
        // javac refuses this: the setter is private.
        slot.setRow("b");
        Slot.getTaken();
        note.text();
        order.getCode().length();
        Order.builder().code("1").build().getCode();
        Pair.of("l").getLeft();
        Stream.of(order).map(Order::getCode);
    }

    void above(Kept kept, Titled titled, Book book, Rare rare) {
        kept.getId();
        kept.setId("a");
        kept.getName();
        kept.setLabel("text");
        kept.setLabel(1);
        titled.getTitle();
        book.getTitle();
        rare.getTitle();
    }
}

class Rare extends Book {
    @Override
    public String getTitle() {
        return super.getTitle();
    }
}

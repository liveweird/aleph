export class Shape {
    next: Shape;
    constructor(readonly sides: number) {}
    area(): number { return 0; }
    check(other: Shape) {
        this.constructor;
        other.constructor;
        this.constructor();
        if (this instanceof Round) this.area();
        other.next.next.next.area;
        new Shape(1).next.next.next.area;
        const away = window;
        away.document.body.id;
    }
}
export class Round extends Shape {}

export type Mixed = Shape & { extra: number };
export type OrderId = string & { __brand: "x" };
export type Tags = readonly string[] & Shape;
export type Pair = (Shape & [number, number]);
export type Handler = (() => void) & { once: true };

export function branded(id: OrderId, tags: Tags, pair: Pair, handler: Handler, mixed: Mixed) {
    id.length;
    tags.join();
    pair.join();
    handler.call();
    mixed.extra;
}

export class Holder {
    at: Shape;
    first: Shape;
}

export function tested(shape: Shape, other: Shape, holder: Holder) {
    while ((shape = other) instanceof Round) shape.area();
    other.area();
    if (holder?.["at"] instanceof Round) holder.at.area();
    holder.first.area();
}

export interface Order { total(): number }

namespace Shop {
    export interface Order { paid(): boolean }
}

namespace Shop {
    export function pay(order: Order) { order.total(); order.paid(); }
}

namespace Once.Only {
    export function show(order: Order) { order.total(); }
}

export interface Record { size(): number }
export interface Pick<T> { one(): T }
export type Chosen = Pick<Order>;

export function named(record: Record, chosen: Chosen) {
    record.size();
    chosen.one();
}

import type { Dispatch } from "react";

export interface Customer { name: string }

export interface Order {
    id: string;
    total: number;
    customer: Customer;
    note?: string;
    cancel(reason: string): void;
}

export class Circle {
    static unit(): number { return 1; }
    area(): number { return 1; }
}

export class Round {
    area(): number { return 2; }
}

export function read(order: Order) {
    order.total;
    order.cancel("no");
    order.missing;
    order.customer.name = "new";
}

export function optional(maybe: Order | null, opt?: Order, gone: undefined | null | Order = null) {
    maybe?.total;
    opt!.note;
    gone?.cancel("yes");
}

export function outside(when: Date, set?: Dispatch<number>, many?: Order | Circle) {
    when.getTime();
    set?.call(null, 1);
    many?.area();
}

export function casts(x: unknown, order: Order | undefined) {
    (x as Order).id;
    order!.id;
    (order satisfies Order | undefined)?.total;
    ((x) as Order).total = 1;
}

export function shadowed<Order>(order: Order) { order.total; }

export function constructed(loaded: unknown) {
    const made = new Circle();
    {
        const Circle = 1;
        made.area();
    }
    let later = new Circle();
    later.area();
    const copy = made;
    copy.area();
    Circle.unit();
    const as: Circle = loaded;
    as.area();
    const plain = loaded;
    plain.missing;
}

export function narrowed(shape: Round, other: Round) {
    if (shape instanceof Round) shape.area();
    const again = shape;
    again.area();
    other.area();
}

export function early() {
    function uses() { ready.area(); }
    const ready = new Circle();
    return uses;
}

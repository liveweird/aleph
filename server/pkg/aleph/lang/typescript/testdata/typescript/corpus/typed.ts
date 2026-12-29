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

export type Same = Order;

export interface State {
    items: Order[];
    first: Order;
}

export function circle(size: number): Circle { return new Circle(); }
export function pick(x: number): Circle;
export function pick(x: string): Round;
export function pick(x: any): Circle { return x; }
export function itself<T>(x: T): T { return x; }
export const sized = <Circle,>(x: Circle): Circle => x;
declare function loadOrder(): Order;

export class Store {
    private state: State;
    current: Same | null = null;
    static shared: Store;
    get latest(): Order { return this.state.first; }
    load(): Round { return new Round(); }
    run(x: unknown) {
        this.state.items.length;
        this.state.first.total;
        this.load().area();
        this.latest.cancel("no");
        this.current?.id;
        Store.shared.load();
        (x as Same).id;
        const taken = circle(1);
        taken.area();
        circle(2).area();
    }
}

export const kept: Order = loadOrder();
export const held = new Store();

export function across(many: State) {
    kept.total;
    held.load();
    pick(1).area();
    itself(kept).total;
    sized(new Circle()).area();
    loadOrder().customer.name;
    many.first.note;
}

export type Line = {
    order: Order;
    count: number;
    total(): Order;
};

export function byAlias(line: Line) {
    line.order;
    line.order.total = 2;
    line.total().id;
    line.missing;
}

export function row({ order, count: n }: Line, { open }: { open: Order }) {
    order.total;
    open.cancel("x");
    n.toFixed();
}

export function apart(order: Order, line: Line, other: Line) {
    const { customer, note = "" } = order;
    customer.name;
    const { "order": inner = order } = line;
    inner.id;
    const { customer: { name }, ...rest } = order;
    rest.id;
    name.length;
    const [first] = other;
    first.id;
    if (other.order instanceof Object) {
        const { order: narrowed } = other;
        narrowed.total;
    }
}

export function defaults(line: Line, { open = line.order }: { open?: Order }) {
    const { order = new Circle() } = line;
    order.id;
    open.id;
}

export function told(state: State, loose: unknown) {
    kept.customer.name;
    state.first.customer.name;
    new Store().current.id;
    (loose as State).first.total;
    (loose as any).first.total;
    const latest = kept.customer;
    latest.name.length;
    const other = loose;
    other.first.total;
    this.state.items;
    kept!.customer;
}

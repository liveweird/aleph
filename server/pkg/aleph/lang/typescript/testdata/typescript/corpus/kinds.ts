import type { Money } from "./money";

export const LIMIT = 10;
const { low, high: top = 3, ...others } = readBounds();
let [first, , second] = [1, 2, 3];
export let current: string | undefined;

export interface Port<T extends object = {}> extends Closeable, Named<T> {
    readonly name: string;
    note?: string;
    "quoted name": number;
    send(message: T, retries?: number): Promise<void>;
    (call: string): void;
    [key: string]: unknown;
}

export type Shape = { kind: "circle"; radius: number } | { kind: "square", side: number };
type Pair<A, B> = [A, B];

export enum Level { Low, High = 10, "very high" }
declare const enum Flag { On = "on" }

export abstract class Account<T extends Money> extends Base<T> implements Port<T>, Closeable {
    static count = 0;
    static readonly #limit: number = 5;
    private balance: number;
    protected readonly owner?: string;
    declare tag: string;
    handler = (event: string) => event.length;

    constructor(readonly id: string, private limit = 10, plain: number) { super(); }

    get total(): number { return this.balance; }
    set total(value: number) {
        this.balance = value;
    }
    get fixed() { return 1; }

    find(id: string): T;
    find(id: number): T;
    find(id: string | number): T { return load(id); }

    protected async *pages(size: number = 10, ...rest: string[]): AsyncGenerator<T> { yield* []; }
    static of({ a, b }: Options, [c]: number[]): void {}
    abstract close(): void;
    ["computed" + 1]() {}
    #secret() {}
}

export function parse(text: string): Shape;
export function parse(text: string, strict: boolean): Shape;
export function parse(text: string, strict = false): Shape { return JSON.parse(text); }

function isShape(this: Window, value: unknown): value is Shape { return value !== null; }

export async function* stream<T>(source: AsyncIterable<T>) { yield* source; }

export const toMoney = async (value: number, currency = "PLN"): Promise<Money> => ({ value, currency }), other = x => x;
const legacy = function named(a: string) { return a; };
declare function outside(a: string): void;
declare let later: Money;

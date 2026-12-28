@sealed("a")
export abstract class Store<T extends object = {}> extends Base<T> implements Disposable, Reader<T> {
  static #count = 0;
  readonly name: string;
  protected items?: T[] = [];
  declare tag: symbol;

  constructor(private readonly key: string, public limit = 10) {
    super(key);
    this.name = key;
  }

  static {
    Store.#count += 1;
  }

  @memo
  get size(): number {
    return this.items?.length ?? 0;
  }

  set size(value: number) {
    this.limit = value;
  }

  abstract read(id: number): Promise<T | undefined>;
  async *all(): AsyncGenerator<T> {
    yield* this.items!;
  }
  ["computed"](this: Store<T>, ...rest: unknown[]): void {}
}
const anonymous = class extends Store<Date> {};

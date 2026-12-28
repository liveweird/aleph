export interface Shape extends Named, Partial<Sized> {
  (scale: number): string;
  new (name: string): Shape;
  readonly [key: string]: unknown;
  area?(): number;
}
export type Kind = "circle" | `square-${number}`;
type Mapped<T> = { readonly [K in keyof T]?: T[K] extends infer U ? U : never };
type Pick2 = Mapped<Shape>["area"];
export const enum Level {
  Low = 1,
  High = Low << 1,
}
function isShape(value: unknown): value is Shape;
function isShape(value: unknown): boolean {
  return typeof value === "object" && value !== null;
}
const kinds = ["circle"] as const satisfies readonly Kind[];
const cast = <Shape>(<unknown>kinds);
const generic = <T,>(value: T): T => value;
const plain = <T>(value: T): T => value;
let query: typeof kinds;

export class Circle {
    static readonly unit = 1;
    area() { return Circle.unit; }
}
export function circle(from: unknown): Circle { return new Circle(); }
export interface Both { a: Circle }
export const Both = { a: 1 };

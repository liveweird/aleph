export interface Money { amount: number }
export function load(): Money { return { amount: 1 }; }
function keep(value: unknown, more?: unknown) { return [value, more]; }
export { keep as save };

// Above each declaration: cognitive, cyclomatic, depth, in passed functions.
// 4 4 1 0
export function chain(a: number) {
    if (a > 3) { return 1; } else if (a > 2) { return 2; } else if (a > 1) { return 3; } else { return 4; }
}
// 6 4 3 0
function nested(rows: number[][]) {
    for (const row of rows) { for (const x of row) { if (x) { return x; } } }
}
// 3 3 2 0
const ternaries = (a: boolean, b: boolean) => (a ? (b ? 1 : 2) : 3);
// 1 4 1 0
function pick(kind: string) {
    switch (kind) { case "a": return 1; case "b": case "c": return 2; default: return 3; }
}
// 3 5 0 0
function logic(a: boolean, b: boolean, c: boolean, d: boolean) { return a && b && (c || d) && !a; }
// 0 1 0 0
function gives(a?: { b?: number }) { return a?.b ?? 1; }
// 6 5 2 0
function loops(xs: number[]) {
    outer: while (xs.length) { do { xs.pop(); } while (xs.length > 5); break outer; }
    try { xs.pop(); } catch { return; } finally { xs.push(1); }
    for (let i = 0; i < 3; i++) xs.push(i);
}
// 2 2 2 2
function passes(xs: number[]) { return xs.map((x) => { if (x) { return 1; } return 2; }).filter(function (y) { return y; }); }
class Holder {
    // 1 2 1 0
    size = window ? 1 : 2;
    // 1 2 1 0
    constructor(private wide = window ? 3 : 4) {}
    // 2 3 1 0
    get both() { return this.wide ? 1 : 2; }
    set both(v) { if (v) { this.wide = v; } }
    // 2 2 2 2
    handler = () => { if (this.wide) { return 1; } };
}
// 2 2 2 2
const table = { run() { if (window) { return 1; } } };
// 0 1 0 0
function around() {
    return [1].map(() => {
        // 1 2 1 0, and in a passed function
        function inside() { if (window) { return 1; } }
        return inside;
    });
}
// The file: 1 2 1 0
if (window) { around(); }

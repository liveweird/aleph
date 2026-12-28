export function outer(value: number) {
    const local = value + 1;
    function helper(a: string) {
        interface Row { id: number }
        return a;
    }
    class Inner {
        id = 1;
        run() { return () => { type Deep = string; }; }
    }
    const arrow = () => { function inArrow() {} };
    enum Mode { A }
    return helper("a");
}

const table = {
    method() { function inMethod() {} return 1; },
    get value() { return 2; },
    field: 3,
};

const Anonymous = class { hidden = 1; run() {} };

class Holder {
    build() { return new (class { hidden() {} })(); }
}

{
    const blockLocal = 1;
    function inBlock() {}
}
if (table) { let notMine = 1; }

namespace Space {
    export const inSpace = 1;
    export function make() { const x = 1; }
}
declare global {
    interface Window { app: string }
}
declare module "outside" {
    export function given(): void;
}

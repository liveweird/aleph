const path = require("path");
export const add = (a, b = 2, ...rest) => a + b;
export class Store {
    #items = [];
    add(item) { this.#items.push(item); }
}
var old = 1, older;
export default { add, old };

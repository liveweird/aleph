/**
 * What the code base in `shared/` holds, counted by hand from its source and from what Kotlin says
 * about it, never copied from what Aleph answered. A change to a file there is a change here.
 *
 * An element is named by its place: `module:app`, `set:app/test`, `package:app/main/shop.app`, a
 * file by its path, a declaration by its file and its names (`…/Order.kt#Order.total`), and what is
 * declared outside the repository as `external:kotlin.Int`.
 */

const CORE = "core/src/main/kotlin/shop/core";
const APP = "app/src/main/kotlin/shop/app";

const PRICED = `${CORE}/Priced.kt`;
const ITEM = `${CORE}/Item.kt`;
const BOOK = `${CORE}/Book.kt`;
const CUSTOMER = `${CORE}/Customer.kt`;
const ORDER = `${CORE}/Order.kt`;
const LABELS = `${CORE}/util/Labels.kt`;
const MAIN = `${APP}/Main.kt`;
const ORDER_TEXT = `${APP}/OrderText.kt`;
const CUSTOMER_TEXT = `${APP}/CustomerText.kt`;
const HANDLERS = `${APP}/Handlers.kt`;
const DISPATCH = `${APP}/Dispatch.kt`;
const RECEIPT = `${APP}/Receipt.kt`;
const ARCHIVE = `${APP}/Archive.kt`;
const AUDIT = `${APP}/Audit.kt`;
const PRICING = `${APP}/Pricing.kt`;
const TEST = "app/src/test/kotlin/shop/app/CheckoutTest.kt";

const INT = "external:kotlin.Int";
const STRING = "external:kotlin.String";
const BOOLEAN = "external:kotlin.Boolean";
const INT_ARRAY = "external:kotlin.IntArray";
const PRINTLN = "external:kotlin.io.println";
const LIST_OF = "external:kotlin.collections.listOf";

/**
 * The last of the two commits of the repository `repos.sh` makes of it. It changed `discount` and nothing else, and its
 * message does not say what it is for.
 */
export const SUMMARY = "A shop";

/** A file with a part the parser cannot take: what it declares is not asserted. */
export const BROKEN_FILE = `${CORE}/Draft.kt`;

/** Over the size limit, so never read: not even its package is known. `repos.sh` writes it. */
export const HUGE_FILE = `${CORE}/Catalogue.kt`;

/** What is recorded and not read, and why. The link and the submodule are made by `repos.sh`. */
export const SKIPPED = {
  [HUGE_FILE]: "TOO_LARGE",
  "docs/Customer.kt": "SYMLINK",
  "vendor/lib": "SUBMODULE",
};

/** The files read as a whole. */
export const INDEXED = [
  PRICED, ITEM, BOOK, CUSTOMER, ORDER, LABELS,
  MAIN, ORDER_TEXT, CUSTOMER_TEXT, HANDLERS, DISPATCH, RECEIPT, ARCHIVE, AUDIT, PRICING, TEST,
];

const CONTAINERS = {
  "module:shop": "jvm.gradle_module",
  "module:core": "jvm.gradle_module",
  "module:app": "jvm.gradle_module",
  "set:core/main": "jvm.source_set",
  "set:app/main": "jvm.source_set",
  "set:app/test": "jvm.source_set",
  "package:core/main/shop.core": "jvm.package",
  "package:core/main/shop.core.util": "jvm.package",
  "package:app/main/shop.app": "jvm.package",
  "package:app/test/shop.app": "jvm.package",
};

/**
 * The declarations of each file. A class has a constructor where its header has parentheses.
 *
 * @type {Record<string, Record<string, string>>}
 */
const DECLARED = {
  [PRICED]: { Priced: "interface", "Priced.price": "function" },
  [ITEM]: { Item: "class", "Item.constructor": "constructor", "Item.title": "property", "Item.price": "function" },
  [BOOK]: { Book: "class", "Book.constructor": "constructor", "Book.price": "function" },
  [CUSTOMER]: { Customer: "class", "Customer.constructor": "constructor", "Customer.name": "property" },
  [ORDER]: {
    Order: "class", "Order.constructor": "constructor", "Order.customer": "property", "Order.item": "property",
    "Order.total": "function",
  },
  [LABELS]: { label: "function" },
  [MAIN]: { main: "function" },
  [ORDER_TEXT]: { describe: "function", summary: "function" },
  [CUSTOMER_TEXT]: { describe: "function" },
  [HANDLERS]: {
    Handler: "interface", "Handler.handle": "function", FastHandler: "class", "FastHandler.handle": "function",
    SlowHandler: "class", "SlowHandler.handle": "function",
  },
  [DISPATCH]: { dispatch: "function" },
  [RECEIPT]: { Receipt: "class" },
  [ARCHIVE]: { keep: "function" },
  [AUDIT]: { audit: "function" },
  [PRICING]: {
    discount: "function", Till: "class", "Till.constructor": "constructor", "Till.cash": "property",
    "Till.stamps": "property", "Till.pay": "function", "Till.balance": "function", "Till.stamp": "function",
    "Till.stampCount": "function",
  },
  [TEST]: { checkoutTotals: "function" },
};

/**
 * Every element of the repository with its kind, but those of the broken and the unread file.
 *
 * @type {Record<string, string>}
 */
export const ELEMENTS = {
  ...CONTAINERS,
  ...Object.fromEntries(INDEXED.map((path) => [path, "kotlin.file"])),
  ...Object.fromEntries(
    Object.entries(DECLARED).flatMap(([path, names]) =>
      Object.entries(names).map(([name, kind]) => [`${path}#${name}`, `kotlin.${kind}`]),
    ),
  ),
};

/**
 * The keys of one element of each sort, written by the rules of `plugins.md`, "Stable keys", with the
 * full name Aleph shows. `fileKey` is that of the file, for what is written in one.
 */
export const KEYS = /** @type {Record<string, { key: string, fileKey?: string, qualifiedName: string }>} */ ({
  "module:core": { key: "jvm.module:core", qualifiedName: ":core" },
  "package:core/main/shop.core": { key: "jvm.package:jvm.set:core/src/main|shop.core", qualifiedName: "shop.core" },
  [BOOK]: { key: `file:${BOOK}`, qualifiedName: BOOK },
  [`${BOOK}#Book`]: { key: "type:Book", fileKey: `file:${BOOK}`, qualifiedName: "shop.core.Book" },
  [`${BOOK}#Book.price`]: { key: "type:Book|callable:price()", fileKey: `file:${BOOK}`, qualifiedName: "shop.core.Book.price" },
  "external:kotlin.Int": { key: "jvm.external-type:kotlin.Int", qualifiedName: "kotlin.Int" },
});

/** The elements of test code; no other is. */
export const TEST_ELEMENTS = ["set:app/test", "package:app/test/shop.app", TEST, `${TEST}#checkoutTotals`];

/**
 * Every place that states a dependency Kotlin leaves no doubt about, all of them `EXACT`:
 * source, kind without `kotlin.`, target, line. The places of `UNSURE` are not among them.
 *
 * @type {[string, string, string, number][]}
 */
export const DEPENDENCIES = [
  [`${PRICED}#Priced.price`, "return_type", INT, 4],
  [`${ITEM}#Item`, "implements", `${PRICED}#Priced`, 3],
  [`${ITEM}#Item.title`, "property_type", STRING, 3],
  [`${ITEM}#Item.price`, "return_type", INT, 4],
  [`${BOOK}#Book`, "extends", `${ITEM}#Item`, 3],
  [`${BOOK}#Book.constructor`, "parameter_type", STRING, 3],
  [`${BOOK}#Book.price`, "return_type", INT, 4],
  [`${CUSTOMER}#Customer.name`, "property_type", STRING, 3],
  [`${ORDER}#Order.customer`, "property_type", `${CUSTOMER}#Customer`, 3],
  [`${ORDER}#Order.item`, "property_type", `${ITEM}#Item`, 3],
  [`${ORDER}#Order.total`, "return_type", INT, 4],
  [`${ORDER}#Order.total`, "reads", `${ORDER}#Order.item`, 4],
  [`${ORDER}#Order.total`, "calls", `${ITEM}#Item.price`, 4],
  [LABELS, "imports", `${CUSTOMER}#Customer`, 3],
  [`${LABELS}#label`, "extension_of", `${CUSTOMER}#Customer`, 5],
  [`${LABELS}#label`, "return_type", STRING, 5],
  [`${LABELS}#label`, "reads", `${CUSTOMER}#Customer.name`, 5],
  [MAIN, "imports", `${BOOK}#Book`, 3],
  [MAIN, "imports", `${CUSTOMER}#Customer`, 4],
  [MAIN, "imports", `${ORDER}#Order`, 5],
  [MAIN, "imports", `${LABELS}#label`, 6],
  [`${MAIN}#main`, "instantiates", `${CUSTOMER}#Customer`, 9],
  [`${MAIN}#main`, "instantiates", `${ORDER}#Order`, 10],
  [`${MAIN}#main`, "instantiates", `${BOOK}#Book`, 10],
  [`${MAIN}#main`, "calls", PRINTLN, 11],
  [`${MAIN}#main`, "calls", `${LABELS}#label`, 11],
  [`${MAIN}#main`, "calls", PRINTLN, 12],
  [`${MAIN}#main`, "calls", `${ORDER}#Order.total`, 12],
  [ORDER_TEXT, "imports", `${CUSTOMER}#Customer`, 3],
  [ORDER_TEXT, "imports", `${ORDER}#Order`, 4],
  [`${ORDER_TEXT}#describe`, "parameter_type", `${ORDER}#Order`, 6],
  [`${ORDER_TEXT}#describe`, "return_type", STRING, 6],
  [`${ORDER_TEXT}#summary`, "parameter_type", `${CUSTOMER}#Customer`, 9],
  [`${ORDER_TEXT}#summary`, "return_type", STRING, 9],
  [CUSTOMER_TEXT, "imports", `${CUSTOMER}#Customer`, 3],
  [`${CUSTOMER_TEXT}#describe`, "parameter_type", `${CUSTOMER}#Customer`, 5],
  [`${CUSTOMER_TEXT}#describe`, "return_type", STRING, 5],
  [`${HANDLERS}#Handler.handle`, "return_type", INT, 4],
  [`${HANDLERS}#FastHandler`, "implements", `${HANDLERS}#Handler`, 7],
  [`${HANDLERS}#FastHandler.handle`, "return_type", INT, 8],
  [`${HANDLERS}#SlowHandler`, "implements", `${HANDLERS}#Handler`, 11],
  [`${HANDLERS}#SlowHandler.handle`, "return_type", INT, 12],
  [`${DISPATCH}#dispatch`, "parameter_type", BOOLEAN, 3],
  [`${DISPATCH}#dispatch`, "return_type", INT, 3],
  [`${DISPATCH}#dispatch`, "instantiates", `${HANDLERS}#FastHandler`, 5],
  [`${DISPATCH}#dispatch`, "instantiates", `${HANDLERS}#SlowHandler`, 5],
  [`${PRICING}#discount`, "parameter_type", INT_ARRAY, 4],
  [`${PRICING}#discount`, "parameter_type", BOOLEAN, 4],
  [`${PRICING}#discount`, "return_type", INT, 4],
  [`${PRICING}#Till.cash`, "property_type", INT, 23],
  [`${PRICING}#Till.stamps`, "property_type", INT, 24],
  [`${PRICING}#Till.constructor`, "parameter_type", INT, 26],
  [`${PRICING}#Till.constructor`, "writes", `${PRICING}#Till.cash`, 27],
  [`${PRICING}#Till.constructor`, "writes", `${PRICING}#Till.stamps`, 28],
  [`${PRICING}#Till.pay`, "parameter_type", INT, 31],
  [`${PRICING}#Till.pay`, "writes", `${PRICING}#Till.cash`, 32],
  [`${PRICING}#Till.pay`, "reads", `${PRICING}#Till.cash`, 32],
  [`${PRICING}#Till.balance`, "return_type", INT, 35],
  [`${PRICING}#Till.balance`, "reads", `${PRICING}#Till.cash`, 35],
  [`${PRICING}#Till.stamp`, "writes", `${PRICING}#Till.stamps`, 38],
  [`${PRICING}#Till.stamp`, "reads", `${PRICING}#Till.stamps`, 38],
  [`${PRICING}#Till.stampCount`, "return_type", INT, 41],
  [`${PRICING}#Till.stampCount`, "reads", `${PRICING}#Till.stamps`, 41],
  [TEST, "imports", `${BOOK}#Book`, 3],
  [`${TEST}#checkoutTotals`, "calls", LIST_OF, 6],
  [`${TEST}#checkoutTotals`, "instantiates", `${BOOK}#Book`, 7],
  [`${TEST}#checkoutTotals`, "instantiates", `${BOOK}#Book`, 8],
  [`${TEST}#checkoutTotals`, "calls", PRINTLN, 10],
  [`${TEST}#checkoutTotals`, "calls", `${MAIN}#main`, 11],
];

/**
 * Places where syntax alone cannot be sure. A dependency written there may be missing, or name its
 * target as one of several (`CANDIDATE`). It may be surer than that only about the target in `right`,
 * which is what Kotlin takes.
 *
 * @type {{ about: string, path: string, lines: number[], kinds: string[], right: string[] }[]}
 */
export const UNSURE = [
  {
    about: "two overloads in one package that differ only in the type of the parameter",
    path: ORDER_TEXT,
    lines: [9],
    kinds: ["calls"],
    right: [`${CUSTOMER_TEXT}#describe`],
  },
  {
    about: "a value whose type depends on an `if`",
    path: DISPATCH,
    lines: [6],
    kinds: ["calls"],
    right: [`${HANDLERS}#Handler.handle`],
  },
  {
    about: "an import of a class that is not in the repository, though another has its name",
    path: ARCHIVE,
    lines: [4, 6],
    kinds: ["imports", "parameter_type", "return_type", "uses_type"],
    right: ["external:shop.archive.Receipt"],
  },
];

/** Every name that stays unresolved outside the places of `UNSURE`. */
export const UNRESOLVED = [
  { source: `${AUDIT}#audit`, name: "missingAudit", kind: "kotlin.calls", reason: "NOT_FOUND", count: 1, path: AUDIT, line: 4 },
];

/**
 * The dependencies between the packages of the repository, by category, every place `EXACT`. What
 * stays inside one package is no edge.
 *
 * @type {[string, string, Record<string, number>][]}
 */
export const PACKAGE_EDGES = [
  ["package:core/main/shop.core.util", "package:core/main/shop.core", { IMPORT: 1, EXTENSION: 1, ACCESS: 1 }],
  // Imports: Main 3, OrderText 2, CustomerText 1. Calls: main makes three and calls `total`.
  // Type uses: one parameter each of `describe` twice and `summary`.
  ["package:app/main/shop.app", "package:core/main/shop.core", { IMPORT: 6, CALL: 4, TYPE_USE: 3 }],
  ["package:app/main/shop.app", "package:core/main/shop.core.util", { IMPORT: 1, CALL: 1 }],
  ["package:app/test/shop.app", "package:core/main/shop.core", { IMPORT: 1, CALL: 2 }],
  ["package:app/test/shop.app", "package:app/main/shop.app", { CALL: 1 }],
];

/**
 * The same between modules: a source set counts as its module, so what joins the tests of `app` to
 * its code stays inside.
 *
 * @type {[string, string, Record<string, number>][]}
 */
export const MODULE_EDGES = [["module:app", "module:core", { IMPORT: 8, CALL: 7, TYPE_USE: 3 }]];

/**
 * The cognitive total of each element that has one other than 0, under the rules of version 1
 * (`model.md`, "Complexity"). Every other element of a file that was read, and every module and
 * package that holds one, has 0. No file of the fixture has a lambda, so no score has a part inside
 * passed functions.
 *
 * `discount` of Pricing.kt: the loop 1, the `if` inside it 2, its run of `&&` 1, the `else if` 1, the
 * `else` 1 and the `when` 1. `dispatch`: the `if` 1 and its `else` 1.
 *
 * @type {Record<string, number>}
 */
export const SCORES = {
  "module:shop": 9,
  "module:app": 9,
  "set:app/main": 9,
  "package:app/main/shop.app": 9,
  [PRICING]: 7,
  [`${PRICING}#discount`]: 7,
  [DISPATCH]: 2,
  [`${DISPATCH}#dispatch`]: 2,
};

/**
 * The callables of the fixture that are counted in the spread of the product, by their score: those
 * written outside tests that are no constructor, without what the broken file declares. In all 20.
 *
 * @type {Record<number, number>}
 */
export const PRODUCT_SPREAD = { 0: 18, 2: 1, 7: 1 };

/** The same for test code: `checkoutTotals`. */
export const TEST_SPREAD = { 0: 1 };

/**
 * The page of some elements: what its own code adds, where it stands among the 20 callables of the
 * product, and its constructs as `line level points role`. `dispatch` is above 18 of them (90 in a
 * hundred) and `discount` above 19 (95).
 */
export const PAGES = {
  [`${PRICING}#discount`]: {
    own: { cognitive: 7, inPassed: 0, cyclomatic: 6, depth: 2 },
    percentile: 95,
    // The seventh is the case of the `when`, which adds nothing to this score.
    total: 7,
    constructs: ["6 0 1 LOOP", "7 1 2 BRANCH", "7 1 1 OPERATOR", "9 1 1 ALTERNATIVE", "11 1 1 OTHERWISE", "15 0 1 SWITCH"],
  },
  [`${DISPATCH}#dispatch`]: {
    own: { cognitive: 2, inPassed: 0, cyclomatic: 2, depth: 1 },
    percentile: 90,
    total: 2,
    constructs: ["5 0 1 BRANCH", "5 0 1 OTHERWISE"],
  },
};

/** Adds no point: no depth is kept and no construct listed. The percentile is of a callable alone. */
export const QUIET = /** @type {Record<string, { percentile?: number }>} */ ({
  [`${PRICING}#Till.pay`]: { percentile: 0 },
  // A constructor is not counted in the spread, and test code not among the product's.
  [`${PRICING}#Till.constructor`]: {},
  [`${TEST}#checkoutTotals`]: {},
  [`${PRICING}#Till`]: {},
});

/**
 * Fan-in and fan-out of types, at the level of declarations: other declarations that are joined to
 * it for sure, both in the repository, those in test code not counted. An import is written in a
 * file, so it counts for none.
 *
 * `Item`: used by `Book` and `Order`, uses `Priced`. `Book`: used by `main` (and by the test, not
 * counted), uses `Item`. `Customer`: used by `Order`, `label`, `main`, the `describe` of
 * CustomerText.kt and `summary`. `Order`: used by `main` and the `describe` of OrderText.kt, uses
 * `Customer` and `Item`.
 *
 * @type {Record<string, { fanIn: number, fanOut: number }>}
 */
export const FAN = {
  [`${ITEM}#Item`]: { fanIn: 2, fanOut: 1 },
  [`${BOOK}#Book`]: { fanIn: 1, fanOut: 1 },
  [`${CUSTOMER}#Customer`]: { fanIn: 5, fanOut: 0 },
  [`${ORDER}#Order`]: { fanIn: 2, fanOut: 2 },
  [`${PRICING}#Till`]: { fanIn: 0, fanOut: 0 },
};

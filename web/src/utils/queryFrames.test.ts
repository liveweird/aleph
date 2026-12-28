import { describe, expect, test } from "vitest";
import { element } from "../test/graph";
import { answerFrames, mayHoldOne } from "./queryFrames";

const inside = (id: string, parent: string, name = parent) => element(id, { parent: { id: parent, name } });
const frames = (elements: ReturnType<typeof answerFrames>) => elements.map((one) => one.parent?.name ?? "-");

describe("the frames of an answer", () => {
  test("stands what holds others of the answer in a frame of its name with them", () => {
    const answer = [
      element("1", { name: "Order", parent: { id: "9", name: "Order.kt" } }),
      inside("2", "1", "Order"),
      inside("3", "1", "Order"),
    ];
    expect(frames(answerFrames(answer))).toEqual(["Order", "Order", "Order"]);
    expect(answerFrames(answer)[0].parent).toEqual({ id: "1", name: "Order" });
    expect(mayHoldOne(answer)).toBe(true);
  });

  test("leaves what holds and is held in the frame it is held in", () => {
    const answer = [
      element("1", { name: "shop" }),
      element("2", { name: "Order.kt", parent: { id: "1", name: "shop" } }),
      element("3", { name: "Order", parent: { id: "2", name: "Order.kt" } }),
    ];
    expect(frames(answerFrames(answer))).toEqual(["shop", "shop", "Order.kt"]);
  });

  test("draws no frame round one element whose name says it all", () => {
    const answer = [
      inside("1", "10", "Order.kt"),
      element("2", { name: "Item", parent: { id: "11", name: "Item.kt" } }),
      element("3", { name: "price", parent: { id: "12", name: "Item.kt" } }),
      element("4", { name: "Book", parent: { id: "13", name: "Book" } }),
    ];
    answer[0].name = "Order";
    // A lone element keeps a frame that says where it is.
    expect(frames(answerFrames(answer))).toEqual(["-", "-", "Item.kt", "-"]);
    expect(mayHoldOne(answer)).toBe(false);
  });

  test("may hold one another where the levels differ, although nothing says which holds which", () => {
    const type = element("1", { name: "Order", category: "TYPE", parent: { id: "9", name: "Order.kt" } });
    const other = element("2", { name: "Item", category: "TYPE", parent: { id: "8", name: "Item.kt" } });
    const shop = element("3", { name: "shop", category: "NAMESPACE" });
    const run = element("4", { name: "run", category: "CALLABLE" });
    const total = element("5", { name: "total", category: "VALUE" });
    const modules = [element("6", { name: "a", category: "MODULE" }), element("7", { name: "b", category: "MODULE" })];

    expect(mayHoldOne([type, other])).toBe(false);
    expect(mayHoldOne([shop, type])).toBe(true);
    expect(mayHoldOne([type, run])).toBe(true);
    expect(mayHoldOne([run, total])).toBe(false);
    expect(mayHoldOne(modules)).toBe(true);
  });
});

describe("the frames of one name", () => {
  const method = (id: string, type: string, holder: string, name: string) =>
    element(id, { name, qualifiedName: `${holder}.${name}`, category: "CALLABLE", parent: { id: type, name: "Order" } });
  const labels = (elements: ReturnType<typeof answerFrames>) => elements.map((one) => one.parent?.name);

  test("are lengthened by what holds them until they differ, and the others keep theirs", () => {
    const answer = [
      method("1", "10", "app.billing.Order", "total"),
      method("2", "11", "app.shop.Order", "total"),
      element("3", { name: "run", qualifiedName: "app.Job.run", parent: { id: "12", name: "Job" } }),
      element("4", { name: "stop", qualifiedName: "app.Job.stop", parent: { id: "12", name: "Job" } }),
    ];
    expect(labels(answerFrames(answer))).toEqual(["…billing.Order", "…shop.Order", "Job", "Job"]);
  });

  test("take as many segments as it needs, and those of a holder that is drawn", () => {
    const answer = [
      element("1", { name: "Order", qualifiedName: "a.x.billing.Order" }),
      method("2", "1", "a.x.billing.Order", "total"),
      method("3", "11", "a.y.billing.Order", "total"),
    ];
    expect(labels(answerFrames(answer))).toEqual(["…x.billing.Order", "…x.billing.Order", "…y.billing.Order"]);
  });

  test("say where a file lies, by what is in it", () => {
    const inFile = (id: string, file: string, qualifiedName: string, name: string) =>
      element(id, { name, qualifiedName, category: "TYPE", parent: { id: file, name: "Routes.kt" } });
    const answer = [
      inFile("1", "10", "app.users.Get", "Get"),
      inFile("2", "10", "app.users.Put", "Put"),
      inFile("3", "11", "app.orders.Get", "Get"),
      inFile("4", "11", "app.orders.Put", "Put"),
    ];
    expect(labels(answerFrames(answer))).toEqual([
      "…users · Routes.kt",
      "…users · Routes.kt",
      "…orders · Routes.kt",
      "…orders · Routes.kt",
    ]);
  });

  test("stay as they are where nothing around them can be told", () => {
    const answer = [method("1", "10", "Order", "total"), element("2", { name: "x", parent: { id: "11", name: "Order" } })];
    expect(labels(answerFrames(answer))).toEqual(["Order", "Order"]);
  });
});

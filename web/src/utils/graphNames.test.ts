import { describe, expect, test } from "vitest";
import type { ElementCategory, GraphElement } from "./graphModel";
import { framePrefixes, nodeNames } from "./graphNames";

const element = (id: string, name: string, over: Partial<GraphElement> = {}): GraphElement => ({
  id,
  name,
  qualifiedName: name,
  kind: "jvm.package",
  category: "NAMESPACE",
  external: false,
  test: false,
  ...over,
});

const texts = (...elements: GraphElement[]) => [...nodeNames(elements).values()].map((name) => name.text);

const inFile = (id: string, path: string) =>
  element(id, path.split("/").at(-1)!, { qualifiedName: path, category: "FILE" });

const inCategory = (category: ElementCategory, id: string, name: string, qualifiedName = name) =>
  element(id, name, { qualifiedName, category });

describe("nodeNames", () => {
  test("leaves a short name alone and keeps the telling end of a long container name", () => {
    expect(texts(element("1", "app.http"), element("2", "dev.aleph.shop.config"))).toEqual([
      "app.http",
      "…shop.config",
    ]);
    expect(nodeNames([element("1", "dev.aleph.shop.config")]).get("1")).toEqual({
      text: "…shop.config",
      full: "dev.aleph.shop.config",
      separator: ".",
    });
  });

  test("takes the separator from the qualified name", () => {
    expect(texts(element("1", "crate::storage::postgres::pool"))).toEqual(["…postgres::pool"]);
    expect(texts(element("1", "github.com/aleph/shop/storage"))).toEqual(["…shop/storage"]);
    expect(texts(element("1", ":server-with-a-long-name"))).toEqual([":server-with-a-long-name"]);
  });

  test("keeps enough segments to tell two boxes apart", () => {
    expect(texts(element("1", "dev.aleph.shop.orders.internal"), element("2", "dev.aleph.shop.users.internal"), element("3", "a.b"))).toEqual([
      "…orders.internal",
      "…users.internal",
      "a.b",
    ]);
    expect(texts(element("1", "com.acme.billing.domain.model"), element("2", "com.acme.orders.domain.model"))).toEqual([
      "…billing.domain.model",
      "…orders.domain.model",
    ]);
  });

  test("gives files of one name their folder, and never splits a file name at its dot", () => {
    const names = nodeNames([inFile("1", "app/billing/App.kt"), inFile("2", "app/orders/App.kt")]);
    expect([...names.values()]).toEqual([
      { text: "…billing/App.kt", full: "app/billing/App.kt", separator: "/" },
      { text: "…orders/App.kt", full: "app/orders/App.kt", separator: "/" },
    ]);
    expect(texts(element("1", "settings.gradle.kts", { category: "FILE" }))).toEqual(["settings.gradle.kts"]);
  });

  test("shortens only containers, yet tells two declarations of one name apart by what holds them", () => {
    expect(texts(inCategory("CALLABLE", "1", "String.toOrderReference", "app.String.toOrderReference"))).toEqual([
      "String.toOrderReference",
    ]);
    expect(texts(inCategory("CALLABLE", "1", "place", "app.OrderService.place"))).toEqual(["place"]);
    expect(
      texts(
        inCategory("CALLABLE", "1", "place", "app.OrderService.place"),
        inCategory("CALLABLE", "2", "place", "app.CartService.place"),
      ),
    ).toEqual(["…OrderService.place", "…CartService.place"]);
  });

  test("leaves two elements of one qualified name alike, without lengthening them", () => {
    expect(texts(element("1", "dev.aleph.shop.orders"), element("2", "dev.aleph.shop.orders", { test: true }))).toEqual([
      "…shop.orders",
      "…shop.orders",
    ]);
  });

  test("cuts one long segment in the middle, past two lines", () => {
    const long = "AbstractTransactionalOrderRepositoryImplementationForPostgres";
    expect(texts(inCategory("TYPE", "1", long))).toEqual(["AbstractTransacti…ationForPostgres"]);
    expect(texts(element("1", `app.core.${long}`))).toEqual(["…AbstractTransact…ationForPostgres"]);
    expect(texts(inCategory("TYPE", "1", "ThirtyFourCharactersFitOnTwoLines"))).toEqual(["ThirtyFourCharactersFitOnTwoLines"]);
  });

  test("shows where two names part when the middle cut would hide it", () => {
    const name = (one: string) => `AnUncommonlyLongPrefix${one}AndAnUncommonlyLongSuffix`;
    const [first, second] = texts(inCategory("TYPE", "1", name("Alpha")), inCategory("TYPE", "2", name("Bravo")));
    expect(first).toContain("Alpha");
    expect(second).toContain("Bravo");
  });
});

const inModule = (module: string, id: string, name: string, over: Partial<GraphElement> = {}) =>
  element(id, name, { parent: { id: module, name: module }, ...over });

describe("the prefix a frame's packages share", () => {
  test("is said once by the frame, and left out of their boxes", () => {
    const packages = [
      inModule("server", "1", "ch.nokillswit"),
      inModule("server", "2", "ch.nokillswit.labels"),
      inModule("server", "3", "ch.nokillswit.infra.db"),
    ];

    expect(framePrefixes(packages)).toEqual(new Map([["server", { text: "ch.nokillswit", separator: "." }]]));
    // The package that is the prefix keeps its name; every box is still known by its whole one.
    expect([...nodeNames(packages).values()]).toEqual([
      { text: "ch.nokillswit", full: "ch.nokillswit", separator: "." },
      { text: "labels", full: "ch.nokillswit.labels", separator: "." },
      { text: "infra.db", full: "ch.nokillswit.infra.db", separator: "." },
    ]);
  });

  test("is each frame's own, so one short name may stand in two of them", () => {
    const names = nodeNames([
      inModule("a", "1", "com.acme.billing.util"),
      inModule("a", "2", "com.acme.billing.model"),
      inModule("b", "3", "com.acme.orders.util"),
      inModule("b", "4", "com.acme.orders.model"),
    ]);

    expect([...names.values()].map((name) => name.text)).toEqual(["util", "model", "util", "model"]);
  });

  test("leaves long rests short, and tells them apart within the frame", () => {
    const names = nodeNames([
      inModule("a", "1", "dev.aleph.adapters.persistence.orders.internal"),
      inModule("a", "2", "dev.aleph.adapters.messaging.orders.internal"),
    ]);

    expect([...names.values()].map((name) => name.text)).toEqual([
      "persistence.orders.internal",
      "messaging.orders.internal",
    ]);
  });

  test("is none for one package, for packages that share nothing, and for a frame that holds other things", () => {
    expect(framePrefixes([inModule("a", "1", "dev.aleph.shop")]).size).toBe(0);
    expect(framePrefixes([inModule("a", "1", "app.http"), inModule("a", "2", "org.acme")]).size).toBe(0);
    expect(framePrefixes([inModule("a", "1", "app"), inModule("a", "2", "web")]).size).toBe(0);
    const mixed = [inModule("a", "1", "app.http"), inModule("a", "2", "app.Main", { category: "TYPE" })];
    expect(framePrefixes(mixed).size).toBe(0);
    expect(framePrefixes([element("1", "app.http"), element("2", "app.users")]).size).toBe(0);
  });
});

describe("names told apart within their frames", () => {
  const method = (id: string, type: string, name: string) =>
    element(id, name, { qualifiedName: `app.${type}.${name}`, category: "CALLABLE", parent: { id: type, name: type } });

  test("are the short ones on the boxes, and still the whole ones where a box is named alone", () => {
    const names = [...nodeNames([method("1", "Order", "price"), method("2", "Item", "price"), method("3", "Item", "total")], true).values()];
    expect(names.map((name) => name.text)).toEqual(["price", "price", "total"]);
    expect(names.map((name) => name.full)).toEqual(["app.Order.price", "app.Item.price", "total"]);
  });

  test("are lengthened where two boxes of one frame read alike", () => {
    const one = element("1", "run", { qualifiedName: "a.Job.run", category: "CALLABLE", parent: { id: "f", name: "Job.kt" } });
    const two = element("2", "run", { qualifiedName: "a.Task.run", category: "CALLABLE", parent: { id: "f", name: "Job.kt" } });
    expect([...nodeNames([one, two], true).values()].map((name) => name.text)).toEqual(["…Job.run", "…Task.run"]);
  });
});

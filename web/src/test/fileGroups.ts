// A small answer of `getFileGroups`, and its builders.
import type { FileGroup, FileGroups, GroupedFile } from "../api/fileGroups";

export function groupedFile(id: number, name: string, over: Partial<GroupedFile> = {}): GroupedFile {
  return { id, name, path: `src/${name}`, packageId: 101, groupId: 0, together: 100, ...over };
}

export function fileGroup(id: number, over: Partial<FileGroup> = {}): FileGroup {
  return { id, words: ["cart", "order"], centralFile: { id: 1, name: "Cart.kt" }, files: 8, settled: true, ...over };
}

const PACKAGES = ["cart", "db", "mail", "pay", "web"].map((name, index) => ({
  id: 101 + index,
  name: `dev.shop.${name}`,
  qualifiedName: `dev.shop.${name}`,
}));
const [, DB, MAIL, PAY, WEB] = PACKAGES.map((one) => one.id);

/**
 * Three groups: the first of five packages, four of them small; the second without words; the third not settled. One
 * file is tied to nothing and one lies in no package.
 */
export function fileGroups(over: Partial<FileGroups> = {}): FileGroups {
  return {
    grain: "COARSE",
    groups: [
      fileGroup(0),
      fileGroup(1, { words: [], centralFile: { id: 9, name: "Money.kt" }, files: 3 }),
      fileGroup(2, { words: ["misc"], files: 2, settled: false }),
    ],
    packages: PACKAGES,
    files: [
      groupedFile(1, "Cart.kt"),
      groupedFile(2, "Order.kt"),
      groupedFile(3, "Item.kt", { together: 69 }),
      groupedFile(4, "Basket.kt", { together: 70 }),
      groupedFile(5, "Checkout.kt", { packageId: PAY }),
      groupedFile(6, "Page.kt", { packageId: WEB }),
      groupedFile(7, "Store.kt", { packageId: DB }),
      groupedFile(8, "Notice.kt", { packageId: MAIL }),
      groupedFile(9, "Money.kt", { packageId: PAY, groupId: 1 }),
      groupedFile(10, "Price.kt", { packageId: PAY, groupId: 1 }),
      groupedFile(11, "Tax.kt", { packageId: PAY, groupId: 1 }),
      groupedFile(12, "Pool.kt", { packageId: DB, groupId: 2, together: 40 }),
      groupedFile(13, "Rows.kt", { packageId: DB, groupId: 2 }),
      groupedFile(14, "Alone.kt", { packageId: MAIL, groupId: undefined, together: undefined }),
      groupedFile(15, "Main.kt", { packageId: undefined, groupId: undefined, together: undefined }),
    ],
    ties: [
      { firstId: 1, secondId: 2 },
      { firstId: 3, secondId: 1 },
      { firstId: 1, secondId: 5 },
      { firstId: 1, secondId: 9 },
      { firstId: 1, secondId: 7 },
    ],
    totalFiles: 15,
    truncated: false,
    leftOut: { test: 0, generated: 0 },
    ...over,
  };
}

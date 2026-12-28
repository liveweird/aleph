import fs from "node:fs";
import * as path from "node:path";
import React, { useMemo as memo, type FC } from "react";
import type { Shape } from "./types.js";
import "./styles.css";
import legacy = require("./legacy");

export { memo, type Shape };
export * from "./all";
export * as everything from "./all";
export { default } from "./main";
export default function main(): void {}
export const lazy = () => import("./lazy");
declare module "vite" {
  interface Env {
    mode: string;
  }
}
namespace Inner {
  export const x = 1;
}
declare global {
  interface Window {
    aleph?: FC;
  }
}
export = legacy;
void [fs, path, React, Inner];

import "./setup";
import theme from "./theme";
import * as api from "../api/client";
import { Button, type Props as ButtonProps, helper as assist, default as fallback } from "@scope/ui/button";
import type { User } from './user';
import type Settings from "./settings";
import both, { extra } from "./both";
import styles from "./app.module.css";
import workerUrl from "./worker.ts?worker";
import data from "./data.json" with { type: "json" };
import fs = require("fs");

export { join, type Path as FilePath } from "node:path";
export * from "./everything";
export * as shapes from "./shapes";
export { default } from "./main";
export { default as Main } from "./main";

const secret = 1;
export type Name = string;
interface Name2 { a: string }
const Name2 = 5;
function run() { return import("./lazy"); }
const later = () => import(`./${secret}`);
export { secret as shared, run, theme as colours, Name2, missing };
export default run;

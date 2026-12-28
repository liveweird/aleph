import classes from "./panel.module.css";
import texts, { version } from "./texts.json";
import icon from "./icon.svg?react";
import { Panel } from "./ui";

export const size = classes.length;
export function Shown() { return <Panel className={classes.root} title={texts.title} icon={icon} version={version} />; }
export function Other(classes: string[]) { register(classes, texts); return classes.map(String); }

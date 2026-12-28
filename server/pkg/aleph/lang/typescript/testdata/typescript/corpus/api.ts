export * as shapes from "./shapes";
export interface Named<T> { name: T }
export interface Closable { close(): void }
export async function fetch<T>(count: number): Promise<T> { return (await window.fetch(String(count))).json(); }
export let state = 1;

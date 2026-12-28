async function run(items: Map<string, number[]>, { limit = 3, ...others }: Options): Promise<void> {
  outer: for (const [key, list] of items) {
    for (let i = 0; i < list.length; i++) {
      if (list[i] > limit && !others.all) continue outer;
      else if (key === "stop" || key === "end") break outer;
      else list[i] ??= 0;
    }
  }
  for (const name in others) delete others[name];
  for await (const line of read()) console.log(`${line}: ${items.get(line)?.[0] ?? "none"}`);
  while (limit) do { others.tick(); } while (others.busy);
  switch (limit) {
    case 1:
    case 2:
      return;
    default:
      throw new Error("no");
  }
  try {
    await others.close?.();
  } catch {
    // Nothing to do.
  } finally {
    done = limit ? /a[/]b/gu.test(key) : (first(), second);
  }
}

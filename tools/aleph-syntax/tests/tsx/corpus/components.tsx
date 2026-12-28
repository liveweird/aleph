import { useState } from "react";
import * as Icons from "./icons";

type Props<T> = { items: T[]; render: (item: T) => React.ReactNode };

export function List<T extends { id: string }>({ items, render }: Props<T>) {
  const [open, setOpen] = useState<boolean>(false);
  return (
    <>
      <Icons.Arrow {...items[0]} data-open={open} onClick={() => setOpen((was) => !was)} />
      {open && items.map((item) => <li key={item.id}>{render(item)} &amp; more</li>)}
      <List<T> items={items} render={render} />
      {/* Nothing else. */}
    </>
  );
}

const Wrapped = memo(List);
export default Wrapped;

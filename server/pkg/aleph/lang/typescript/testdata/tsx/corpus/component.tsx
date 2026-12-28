import { memo, useState } from "react";
import Card from "./Card";

type Props = { title: string; open?: boolean };

// 4 4 2 2
export function Panel({ title, open = true }: Props) {
    const [count, setCount] = useState(0);
    return (
        <Card title={title} onClick={() => setCount(count > 1 ? 0 : count + 1)}>
            {open && <b>{title}</b>}
            {count || "none"}
        </Card>
    );
}

export const Row = <T,>({ item }: { item: T }) => <li>{String(item)}</li>;
export const Wrapped = memo(function Inner(props: Props) { return <Panel {...props} />; });
export default Panel;

import { Card, Panel as Shown } from "./ui";
import * as Icons from "./icons";

const Local = () => <hr />;
export function Page({ Slot, items }: { Slot: Render; items: string[] }) {
    return (
        <Shown title={items[0]} onClick={Local}>
            <Card.Body {...items}><Local/><Slot/><div className="x"></div></Card.Body>
            <Icons.Close size={1}></Icons.Close>
            {items.map(item => <Card<string> key={item} />)}
        </Shown>
    );
}

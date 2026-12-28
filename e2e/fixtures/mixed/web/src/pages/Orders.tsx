import { useState } from "react";
import { listOrders, type Order } from "../api";
import classes from "./Orders.module.css";

const Row = ({ order }: { order: Order }) => <li className={classes.row}>{order.total}</li>;

export function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  return (
    <ul onClick={async () => setOrders(await listOrders(10))}>
      {orders.map((order) => <Row key={order.id} order={order} />)}
    </ul>
  );
}

export interface Order { id: number; total: number }

const PATH = "/orders";

export async function listOrders(limit: number): Promise<Order[]> {
  const response = await fetch(PATH);
  if (!response.ok) return [];
  return (await response.json()).slice(0, limit);
}

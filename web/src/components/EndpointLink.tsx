import type { EndpointSummary } from "../api/endpoints";
import ElementLink from "./ElementLink";

/** An endpoint's method and path as the way to it. `onOpen` is what a plain click does. */
export default function EndpointLink({
  endpoint,
  onOpen,
  current,
  size,
  fw = 400,
  inherit,
}: {
  endpoint: Pick<EndpointSummary, "id" | "method" | "path">;
  onOpen: (endpointId: number) => void;
  current?: boolean;
  size?: string;
  fw?: number;
  inherit?: boolean;
}) {
  const element = { id: endpoint.id, name: `${endpoint.method} ${endpoint.path}` };
  return <ElementLink element={element} onOpen={onOpen} current={current} size={size} fw={fw} inherit={inherit} />;
}

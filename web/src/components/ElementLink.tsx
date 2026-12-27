import { Anchor } from "@mantine/core";
import ElementName from "./ElementName";

/** An element's name as the way into its panel. */
export default function ElementLink({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <Anchor component="button" type="button" size="sm" ta="left" fw={500} maw="100%" onClick={onOpen}>
      <ElementName name={name} />
    </Anchor>
  );
}

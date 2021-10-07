/** @jsxImportSource theme-ui */
import * as RadixTooltip from "@radix-ui/react-tooltip";

export default function Tooltip(): JSX.Element {
  return (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger />
      <RadixTooltip.Content>
        <RadixTooltip.Arrow />
        Sup. Imma tooltip
      </RadixTooltip.Content>
    </RadixTooltip.Root>
  );
}

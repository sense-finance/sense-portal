/** @jsxImportSource theme-ui */
import * as React from "react";
import * as RadixTooltip from "@radix-ui/react-tooltip";

type TooltipProps = {
  content: React.ReactNode;
};

export default function Tooltip({ content, children }: React.PropsWithChildren<TooltipProps>): JSX.Element {
  return (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Content asChild>
        <RadixTooltip.Arrow />
        {content}
      </RadixTooltip.Content>
    </RadixTooltip.Root>
  );
}

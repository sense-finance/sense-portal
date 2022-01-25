/** @jsxImportSource theme-ui */
import { ReactNode, PropsWithChildren } from "react";
import * as RadixTooltip from "@radix-ui/react-tooltip";

type RootAndContentProps = RadixTooltip.TooltipProps & RadixTooltip.TooltipContentProps;

export interface TooltipProps extends RootAndContentProps {
  content: ReactNode;
}

export default function Tooltip({
  content,
  children,
  open,
  defaultOpen,
  onOpenChange,
  delayDuration = 100,
  skipDelayDuration = 300,
  ...props
}: PropsWithChildren<TooltipProps>): JSX.Element {
  return (
    <RadixTooltip.Root
      delayDuration={delayDuration}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      skipDelayDuration={skipDelayDuration}
    >
      <RadixTooltip.Trigger asChild>
        <div sx={{ display: "inline-block" }}>{children}</div>
      </RadixTooltip.Trigger>
      <RadixTooltip.Content
        sideOffset={8}
        sx={{
          variant: "tooltips.default",
        }}
        {...props}
      >
        {content}
        <RadixTooltip.Arrow
          sx={{
            fill: "background",
          }}
        />
      </RadixTooltip.Content>
    </RadixTooltip.Root>
  );
}

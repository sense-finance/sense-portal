/** @jsxImportSource theme-ui */
import { ReactNode, PropsWithChildren } from "react";
import * as RadixTooltip from "@radix-ui/react-tooltip";

type RootAndContentProps = RadixTooltip.TooltipProps & RadixTooltip.TooltipContentProps;

export interface TooltipProps extends RootAndContentProps {
  flex?: boolean;
  content: ReactNode;
  fullWidth?: boolean;
  alignRight?: boolean;
}

export default function Tooltip({
  content,
  children,
  open,
  defaultOpen,
  onOpenChange,
  flex,
  alignRight,
  fullWidth,
  delayDuration = 100,
  skipDelayDuration = 300,
  ...props
}: PropsWithChildren<TooltipProps>): JSX.Element {
  return (
    <RadixTooltip.Root
      delayDuration={delayDuration}
      skipDelayDuration={skipDelayDuration}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      <RadixTooltip.Trigger asChild>
        {/* This div was added as RadixTooltip.Trigger does not seem to work
          when the trigger element is a button, or a text node. */}
        <div
          tabIndex={0}
          sx={{
            display: flex ? "inline-flex" : "inline-block",
            width: fullWidth ? "100%" : "auto",
            textAlign: alignRight ? "end" : "inherit",
            "&:focus": { outline: "none" },
          }}
        >
          {children}
        </div>
      </RadixTooltip.Trigger>
      <RadixTooltip.Content
        sideOffset={8}
        sx={{
          variant: "tooltips.default",
          maxWidth: "30rem",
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

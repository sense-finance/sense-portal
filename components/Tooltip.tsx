/** @jsxImportSource theme-ui */
import * as React from "react";
import * as RadixTooltip from "@radix-ui/react-tooltip";
import {
  slideDownAndFade,
  slideLeftAndFade,
  slideRightAndFade,
  slideUpAndFade,
} from "../lib/animation/keyframes";

interface TooltipProps extends RadixTooltip.TooltipProps {
  content: React.ReactNode;
}

export default function Tooltip({
  content,
  children,
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: React.PropsWithChildren<TooltipProps>): JSX.Element {
  return (
    <RadixTooltip.Root delayDuration={100} open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Content
        sx={{
          borderRadius: "small",
          py: 2,
          px: 3,
          fontSize: 1,
          lineHeight: "condensedUltra",
          color: "text",
          backgroundColor: "background",
          boxShadow: "lightPrimary",
          "@media (prefers-reduced-motion: no-preference)": {
            animationTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            willChange: "transform, opacity",
            '&[data-state="delayed-open"]': {
              '&[data-side="top"]': { animation: `${slideDownAndFade} 200ms` },
              '&[data-side="right"]': { animation: `${slideLeftAndFade} 200ms` },
              '&[data-side="bottom"]': { animation: `${slideUpAndFade} 200ms` },
              '&[data-side="left"]': { animation: `${slideRightAndFade} 200ms` },
            },
          },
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

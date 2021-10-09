/** @jsxImportSource theme-ui */
import * as React from "react";
import * as RadixTooltip from "@radix-ui/react-tooltip";
import theme from "../lib/theme";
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
          borderRadius: theme.radii.small,
          padding: `${theme.space[2]}px ${theme.space[3]}px`,
          fontSize: theme.fontSizes[1],
          lineHeight: theme.lineHeights.condensedUltra,
          color: theme.colors.text,
          backgroundColor: theme.colors.background,
          boxShadow: theme.shadows.lightPrimary,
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
        <RadixTooltip.Arrow
          sx={{
            fill: theme.colors.background,
          }}
        />
        {content}
      </RadixTooltip.Content>
    </RadixTooltip.Root>
  );
}

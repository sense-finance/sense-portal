/** @jsxImportSource theme-ui */
import { ReactNode, PropsWithChildren } from "react";
import * as RadixTooltip from "@radix-ui/react-tooltip";
import {
  slideDownAndFade,
  slideLeftAndFade,
  slideRightAndFade,
  slideUpAndFade,
} from "@/lib/animation/keyframes";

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
        <div>{children}</div>
      </RadixTooltip.Trigger>
      <RadixTooltip.Content
        sideOffset={8}
        sx={{
          borderRadius: "small",
          p: 3,
          fontSize: 1,
          lineHeight: "condensedUltra",
          color: "text",
          backgroundColor: "background",
          boxShadow: "primary",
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

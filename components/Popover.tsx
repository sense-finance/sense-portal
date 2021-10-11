/** @jsxImportSource theme-ui */
import * as React from "react";
import * as RadixPopover from "@radix-ui/react-popover";
import { Close } from "theme-ui";
import theme from "../lib/theme";
import {
  slideDownAndFade,
  slideLeftAndFade,
  slideRightAndFade,
  slideUpAndFade,
} from "../lib/animation/keyframes";

interface PopoverProps extends RadixPopover.PopoverProps {
  content: React.ReactNode;
}

export default function Popover({
  content,
  children,
  open,
  defaultOpen,
  onOpenChange,
  modal,
  ...props
}: React.PropsWithChildren<PopoverProps>): JSX.Element {
  return (
    <RadixPopover.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} modal={modal}>
      <RadixPopover.Trigger sx={{ cursor: "pointer" }} asChild>
        {children}
      </RadixPopover.Trigger>
      <RadixPopover.Content
        sx={{
          borderRadius: theme.radii.small,
          padding: theme.space[3],
          width: theme.sizes[7],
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
        {content}
        <RadixPopover.Arrow
          sx={{
            fill: theme.colors.background,
          }}
        />
        <RadixPopover.Close asChild aria-label="Close">
          <Close />
        </RadixPopover.Close>
      </RadixPopover.Content>
    </RadixPopover.Root>
  );
}

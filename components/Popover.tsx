/** @jsxImportSource theme-ui */
import * as React from "react";
import * as RadixPopover from "@radix-ui/react-popover";
import { Close, useThemeUI } from "theme-ui";
import { SkeletonTheme } from "react-loading-skeleton";

import {
  slideDownAndFade,
  slideLeftAndFade,
  slideRightAndFade,
  slideUpAndFade,
} from "@/lib/animation/keyframes";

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
  const { theme } = useThemeUI();

  return (
    <SkeletonTheme
      color={theme?.rawColors?.primary as string | undefined}
      highlightColor={theme?.rawColors?.muted as string | undefined}
    >
      <RadixPopover.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} modal={modal}>
        <RadixPopover.Trigger sx={{ cursor: "pointer" }} asChild>
          {children}
        </RadixPopover.Trigger>
        <RadixPopover.Content
          sx={{
            borderRadius: "small",
            padding: 3,
            width: 7,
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
          <RadixPopover.Arrow
            sx={{
              fill: "background",
            }}
          />
          <RadixPopover.Close asChild aria-label="Close">
            <Close />
          </RadixPopover.Close>
        </RadixPopover.Content>
      </RadixPopover.Root>
    </SkeletonTheme>
  );
}

/** @jsxImportSource theme-ui */
import * as React from "react";
import * as RadixPopover from "@radix-ui/react-popover";
import { ThemeUIStyleObject } from "theme-ui";
import { motion, AnimatePresence } from "framer-motion";

import {
  slideDownAndFade,
  slideLeftAndFade,
  slideRightAndFade,
  slideUpAndFade,
} from "@/lib/animation/keyframes";

interface PopoverProps extends Omit<RadixPopover.PopoverProps, "open" | "defaultOpen" | "onOpenChange"> {
  content: React.ReactNode;
  sx?: ThemeUIStyleObject;
}

export default function Popover({
  content,
  children,
  modal,
  ...props
}: React.PropsWithChildren<PopoverProps>): JSX.Element {
  const [open, setOpen] = React.useState(false);

  return (
    <RadixPopover.Root open={open} onOpenChange={setOpen} modal={modal}>
      <RadixPopover.Trigger sx={{ cursor: "pointer" }} asChild>
        {children}
      </RadixPopover.Trigger>
      <AnimatePresence>
        {open ? (
          <RadixPopover.Content forceMount asChild>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: 0.1 },
              }}
              exit={{ opacity: 0, y: 10, transition: { duration: 0.1 } }}
              sx={{
                willChange: "opacity, transform",
                borderRadius: "small",
                padding: 3,
                width: 7,
                fontSize: 1,
                lineHeight: "condensedUltra",
                color: "text",
                backgroundColor: "background",
                boxShadow: "lightPrimary",
              }}
              {...props}
            >
              {content}
              <RadixPopover.Arrow sx={{ fill: "background" }} />
            </motion.div>
          </RadixPopover.Content>
        ) : null}
      </AnimatePresence>
    </RadixPopover.Root>
  );
}

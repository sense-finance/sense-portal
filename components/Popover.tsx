/** @jsxImportSource theme-ui */
import { useState, PropsWithChildren, ReactNode } from "react";
import * as RadixPopover from "@radix-ui/react-popover";
import { ThemeUIStyleObject } from "theme-ui";
import { motion, AnimatePresence } from "framer-motion";

interface PopoverProps extends Omit<RadixPopover.PopoverProps, "open" | "defaultOpen" | "onOpenChange"> {
  content: ReactNode;
  sx?: ThemeUIStyleObject;
}

export default function Popover({
  content,
  children,
  modal,
  ...props
}: PropsWithChildren<PopoverProps>): JSX.Element {
  const [open, setOpen] = useState(false);

  return (
    <RadixPopover.Root open={open} onOpenChange={setOpen} modal={modal}>
      <RadixPopover.Trigger sx={{ cursor: "pointer" }} asChild>
        {children}
      </RadixPopover.Trigger>
      <AnimatePresence>
        {open ? (
          <RadixPopover.Content forceMount asChild>
            <motion.div
              tabIndex={0}
              initial={{ opacity: 0, y: 10 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: 0.1 },
              }}
              exit={{ opacity: 0, y: 10, transition: { duration: 0.1 } }}
              sx={{
                zIndex: "100",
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

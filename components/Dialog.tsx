/** @jsxImportSource theme-ui */
import { useState, PropsWithChildren, ReactNode, forwardRef } from "react";
import { ThemeUIStyleObject } from "theme-ui";
import * as RadixDialog from "@radix-ui/react-dialog";
import { motion, AnimatePresence } from "framer-motion";

export interface ContentProps extends PropsWithChildren<RadixDialog.DialogProps> {
  sx?: ThemeUIStyleObject;
}

const Content = forwardRef<HTMLDivElement, ContentProps>(
  ({ children, ...props }: ContentProps, ref): JSX.Element => {
    const [open, setOpen] = useState(true);

    const handleClose = () => setOpen(false);

    return (
      <AnimatePresence>
        {open ? (
          <RadixDialog.Portal>
            <RadixDialog.Overlay sx={{ bg: "dialogBackground", backdropFilter: "blur(0.4rem)" }} forceMount>
              <RadixDialog.Content
                forceMount
                asChild
                onInteractOutside={handleClose}
                onEscapeKeyDown={handleClose}
                onPointerDownOutside={handleClose}
                ref={ref}
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { duration: 0.1 } }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  {...props}
                >
                  {children}
                </motion.div>
              </RadixDialog.Content>
            </RadixDialog.Overlay>
          </RadixDialog.Portal>
        ) : null}
      </AnimatePresence>
    );
  }
);

interface RootProps extends PropsWithChildren<RadixDialog.DialogProps> {
  trigger?: ReactNode;
  sx?: ThemeUIStyleObject;
}

function Root({ trigger, children, ...props }: RootProps): JSX.Element {
  return (
    <RadixDialog.Root {...props}>
      {trigger && <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger>}
      {children}
    </RadixDialog.Root>
  );
}

const Close = RadixDialog.Close;

export { Root, Content, Close };

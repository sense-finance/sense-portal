/** @jsxImportSource theme-ui */
import { useBreakpointIndex } from "@theme-ui/match-media";
import { motion } from "framer-motion";

import { fadeIn, slideUp } from "@/lib/animation/keyframes";
import * as Dialog from "@/components/Dialog";

interface PoolDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
}

export default function PoolDialog({
  children,
  isOpen,
  onDismiss,
}: React.PropsWithChildren<PoolDialogProps>): JSX.Element | null {
  const bpi = useBreakpointIndex();

  return (
    <Dialog.Overlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <Dialog.Content
        aria-label="pool dialog"
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "41.4rem" }),
          p: 3,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <motion.div layout>{children}</motion.div>
      </Dialog.Content>
    </Dialog.Overlay>
  );
}

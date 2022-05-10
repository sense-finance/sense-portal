/** @jsxImportSource theme-ui */
import { ThemeUIStyleObject } from "theme-ui";
import {
  DialogOverlay as ReachDialogOverlay,
  DialogContent as ReachDialogContent,
  DialogOverlayProps,
  DialogContentProps,
} from "@reach/dialog";

interface OverlayProps extends DialogOverlayProps {
  children: React.ReactNode;
  sx?: ThemeUIStyleObject;
}

function DialogOverlay({ children, ...props }: OverlayProps): JSX.Element {
  return (
    <ReachDialogOverlay sx={{ bg: "dialogBackground", backdropFilter: "blur(0.4rem)" }} {...props}>
      {children}
    </ReachDialogOverlay>
  );
}

interface ContentProps extends DialogContentProps {
  children: React.ReactNode;
  sx?: ThemeUIStyleObject;
}

function DialogContent({ children, ...props }: ContentProps): JSX.Element {
  return <ReachDialogContent {...props}>{children}</ReachDialogContent>;
}

const Overlay = DialogOverlay;
const Content = DialogContent;

export { Overlay, Content };

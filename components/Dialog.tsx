/** @jsxImportSource theme-ui */
import { ThemeUIStyleObject, useThemeUI } from "theme-ui";
import { SkeletonTheme } from "react-loading-skeleton";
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
  const { theme } = useThemeUI();

  return (
    <SkeletonTheme
      color={theme?.rawColors?.primary as string | undefined}
      highlightColor={theme?.rawColors?.muted as string | undefined}
    >
      <ReachDialogOverlay sx={{ bg: "dialogBackground", backdropFilter: "blur(0.4rem)" }} {...props}>
        {children}
      </ReachDialogOverlay>
    </SkeletonTheme>
  );
}

interface ContentProps extends DialogContentProps {
  children: React.ReactNode;
  sx?: ThemeUIStyleObject;
}

function DialogContent({ children, ...props }: ContentProps): JSX.Element {
  const { theme } = useThemeUI();

  return (
    <SkeletonTheme
      color={theme?.rawColors?.primary as string | undefined}
      highlightColor={theme?.rawColors?.muted as string | undefined}
    >
      <ReachDialogContent {...props}>{children}</ReachDialogContent>
    </SkeletonTheme>
  );
}

const Overlay = DialogOverlay;
const Content = DialogContent;

export { Overlay, Content };

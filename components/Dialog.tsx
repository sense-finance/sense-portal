/** @jsxImportSource theme-ui */
import { PropsWithChildren, ReactNode, forwardRef } from "react";
import { ThemeUIStyleObject } from "theme-ui";
import * as RadixDialog from "@radix-ui/react-dialog";

export interface ContentProps extends PropsWithChildren<RadixDialog.DialogProps> {
  sx?: ThemeUIStyleObject;
}

const Content = forwardRef<HTMLDivElement, ContentProps>(
  ({ children, ...props }: ContentProps, ref): JSX.Element => {
    const handleClose = (e) => e.preventDefault();

    return (
      <RadixDialog.Portal>
        <RadixDialog.Overlay
          sx={{
            display: "grid",
            placeItems: "center",
            position: "fixed",
            inset: 0,
            bg: "dialogBackground",
            backdropFilter: "blur(0.4rem)",
            overflowY: "scroll",
            zIndex: 3,
          }}
        >
          <RadixDialog.Content
            onCloseAutoFocus={handleClose}
            onEscapeKeyDown={handleClose}
            onPointerDownOutside={handleClose}
            onInteractOutside={handleClose}
            sx={{
              position: "fixed",
              backgroundColor: "background",
              borderRadius: "medium",
              p: 4,
              "&:focus": {
                outline: "none",
              },
            }}
            {...props}
            ref={ref}
          >
            {children}
          </RadixDialog.Content>
        </RadixDialog.Overlay>
      </RadixDialog.Portal>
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

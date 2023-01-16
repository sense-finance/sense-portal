/** @jsxImportSource theme-ui */
import { PropsWithChildren, ReactNode, forwardRef } from "react";
import { Flex, Text, Close as ThemeClose, ThemeUIStyleObject } from "theme-ui";
import * as RadixDialog from "@radix-ui/react-dialog";

export interface ContentProps extends PropsWithChildren<RadixDialog.DialogContentProps> {
  sx?: ThemeUIStyleObject;
}

const Content = forwardRef<HTMLDivElement, ContentProps>(
  ({ children, ...props }: ContentProps, ref): JSX.Element => {
    return (
      <RadixDialog.Portal>
        <RadixDialog.Overlay
          onClick={(e) => {
            // This stopPropagtion is necessary to prevent the overlay event from
            // bubbling up to the parent elements and triggering their onClick events.
            e.stopPropagation();
          }}
          sx={{
            display: "grid",
            placeItems: "center",
            position: "fixed",
            inset: 0,
            bg: "dialogBackground",
            backdropFilter: "blur(0.4rem)",
            overflowY: "auto",
            zIndex: 3,
          }}
        >
          <RadixDialog.Content
            sx={{
              my: 6,
              p: 4,
              backgroundColor: "background",
              borderRadius: "medium",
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

interface TriggerProps extends PropsWithChildren<RadixDialog.DialogTriggerProps> {
  sx?: ThemeUIStyleObject;
}

function Trigger({ children, ...props }: TriggerProps): JSX.Element {
  return (
    <RadixDialog.Trigger asChild {...props}>
      {children}
    </RadixDialog.Trigger>
  );
}

const Close = RadixDialog.Close;
interface HeaderProps extends PropsWithChildren<RadixDialog.DialogProps> {
  description?: ReactNode;
  title?: ReactNode;
  topLeftSlot?: ReactNode;
  sx?: ThemeUIStyleObject;
}
function Header({ description, title, topLeftSlot, ...props }: HeaderProps): JSX.Element {
  return (
    <div {...props}>
      <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
        {topLeftSlot ? topLeftSlot : <div />}
        <Text role="heading" sx={{ fontSize: 3 }}>
          {title}
        </Text>
        <RadixDialog.Close asChild>
          <ThemeClose
            aria-label="close"
            sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }}
          />
        </RadixDialog.Close>
      </Flex>

      {description && <Text sx={{ display: "block", fontSize: 0, mt: 3 }}>{description}</Text>}
    </div>
  );
}

export { Root, Trigger, Content, Header, Close };

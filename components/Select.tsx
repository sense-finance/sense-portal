/** @jsxImportSource theme-ui */
import { PropsWithChildren, ReactNode, forwardRef } from "react";
import * as Select from "@radix-ui/react-select";
import { ThemeUIStyleObject } from "theme-ui";

import Icon from "@/components/Icon";

interface RootProps extends PropsWithChildren<Select.SelectProps> {
  trigger?: ReactNode;
  sx?: ThemeUIStyleObject;
}

export const Root = forwardRef<HTMLButtonElement, RootProps>(
  ({ trigger, children, ...props }: RootProps, ref): JSX.Element => {
    return (
      <Select.Root {...props}>
        {trigger || <Trigger ref={ref} />}
        {children}
      </Select.Root>
    );
  }
);

interface ItemProps extends PropsWithChildren<Select.SelectItemProps> {
  sx?: ThemeUIStyleObject;
}

export function Item({ children, ...props }: ItemProps): JSX.Element {
  return (
    <Select.Item
      sx={{
        p: 2,
        color: "highlightNeutral",
        fontWeight: "body",
        outline: "none",
        "&[data-current-nav]": { backgroundColor: "highlightPrimary", color: "text" },
        "&[data-current-selected]": { color: "primary", fontWeight: "body" },
      }}
      {...props}
    >
      {children}
    </Select.Item>
  );
}

type SelectTriggerPropsWithRef = Select.SelectTriggerProps & React.RefAttributes<HTMLButtonElement>;

interface TriggerProps extends SelectTriggerPropsWithRef {
  sx?: ThemeUIStyleObject;
}

export function Trigger({ ...props }: TriggerProps): JSX.Element {
  return (
    <Select.Trigger
      sx={{
        border: "none",
        outline: "none !important",
        cursor: "pointer",
        color: "mutedPrimary",
        opacity: 0.75,
      }}
      {...props}
    >
      <Select.Value />
      <Select.Icon asChild>
        <Icon
          name="chevronDown"
          size="1.2rem"
          sx={{
            color: "text",
            transition: "transform 0.2s",
            '[aria-expanded="true"] &': { transform: "rotate(180deg)" },
          }}
        />
      </Select.Icon>
    </Select.Trigger>
  );
}

interface ContentProps extends Select.SelectContentProps {
  sx?: ThemeUIStyleObject;
}

export function Content({ children, ...props }: PropsWithChildren<ContentProps>): JSX.Element {
  return (
    <Select.Content
      sx={{
        my: 2,
        mx: 1,
        p: 0,
        backgroundColor: "background",
        zIndex: 1,
        borderRadius: "medium",
        border: "1px solid",
        borderColor: "border",
        boxShadow: "lightPrimary",
        overflow: "hidden",
        outline: "none !important",
        "&:focus-within": {
          boxShadow: "lightPrimary",
        },
      }}
      {...props}
    >
      {children}
    </Select.Content>
  );
}

interface ViewportProps extends Select.SelectViewportProps {
  sx?: ThemeUIStyleObject;
}

export function Viewport({ children, ...props }: PropsWithChildren<ViewportProps>): JSX.Element {
  return (
    <Select.Viewport sx={{ maxHeight: "24rem", overflowY: "auto" }} {...props}>
      {children}
    </Select.Viewport>
  );
}

/** @jsxImportSource theme-ui */
import { PropsWithChildren, ReactNode, forwardRef } from "react";
import * as Select from "@radix-ui/react-select";
import { Label } from "@radix-ui/react-label";
import { Button, ThemeUIStyleObject } from "theme-ui";

import Icon from "@/components/Icon";

export interface RootProps extends PropsWithChildren<Select.SelectProps> {
  label?: string | ReactNode;
  trigger?: ReactNode;
  sx?: ThemeUIStyleObject;
}

export const Root = forwardRef<HTMLButtonElement, RootProps>(
  ({ label, trigger, children, ...props }: RootProps, ref): JSX.Element => {
    const root = (
      <Select.Root {...props}>
        {trigger || <Trigger ref={ref} />}
        {children}
      </Select.Root>
    );

    return label ? (
      <Label>
        {label}
        {root}
      </Label>
    ) : (
      root
    );
  }
);

type SelectTriggerPropsWithRef = Select.SelectTriggerProps & React.RefAttributes<HTMLButtonElement>;

export interface TriggerProps extends SelectTriggerPropsWithRef {
  disabled?: boolean;
  sx?: ThemeUIStyleObject;
}

export function Trigger({ disabled, children, ...props }: PropsWithChildren<TriggerProps>): JSX.Element {
  const Wrapper = disabled ? Button : Select.Trigger;

  return (
    <Wrapper
      sx={{
        all: "unset",
        display: "inline-flex",
        gap: 2,
        alignItems: "center",
        justifyContent: "center",
        lineHeight: 1,
        backgroundColor: "background",
        color: "mutedPrimary",
        border: "none",
        outline: "none",
        cursor: "pointer",
        opacity: 0.75,
        "&:hover": { backgroundColor: "muted" },
      }}
      {...props}
    >
      <Select.Value>{children}</Select.Value>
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
    </Wrapper>
  );
}

const scrollButtonStyles = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  height: 25,
  backgroundColor: "white",
  color: "highlightNeutral",
  cursor: "default",
};

export interface ContentProps extends Select.SelectContentProps {
  sx?: ThemeUIStyleObject;
}

export function Content({ children, ...props }: PropsWithChildren<ContentProps>): JSX.Element {
  return (
    <Select.Content
      sx={{
        backgroundColor: "background",
        borderRadius: "medium",
        border: "1px solid",
        borderColor: "border",
        boxShadow: "lightPrimary",
        overflow: "hidden",
        outline: "none",
        zIndex: 2,
        "&:focus-within": {
          boxShadow: "lightPrimary",
        },
      }}
      {...props}
    >
      <Select.SelectScrollUpButton sx={scrollButtonStyles}>
        <Icon name="chevronUp" />
      </Select.SelectScrollUpButton>
      <Viewport>{children}</Viewport>
      <Select.SelectScrollDownButton sx={scrollButtonStyles}>
        <Icon name="chevronDown" />
      </Select.SelectScrollDownButton>
    </Select.Content>
  );
}

export interface ViewportProps extends Select.SelectViewportProps {
  sx?: ThemeUIStyleObject;
}

export function Viewport({ children, ...props }: PropsWithChildren<ViewportProps>): JSX.Element {
  return <Select.Viewport {...props}>{children}</Select.Viewport>;
}

export interface ItemProps extends PropsWithChildren<Select.SelectItemProps> {
  sx?: ThemeUIStyleObject;
}

export const Item = forwardRef<HTMLDivElement, ItemProps>(
  ({ children, ...props }: ItemProps, ref): JSX.Element => {
    return (
      <Select.Item
        sx={{
          all: "unset",
          position: "relative",
          p: 2,
          pl: 5,
          display: "flex",
          alignItems: "center",
          color: "highlightNeutral",
          fontWeight: "body",
          outline: "none",
          userSelect: "none",
          "&:focus": {
            backgroundColor: "highlightPrimary",
          },
          "&[data-disabled]": {
            color: "mutedNeutral",
            pointerEvents: "none",
          },
          '&[data-state="active"]': {
            color: "primary",
          },
        }}
        ref={ref}
        {...props}
      >
        <Select.ItemIndicator
          sx={{
            position: "absolute",
            left: 0,
            pl: 2,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="check" />
        </Select.ItemIndicator>
        <Select.ItemText asChild>
          <div sx={{ display: "inline-flex", flex: 1 }}>{children}</div>
        </Select.ItemText>
      </Select.Item>
    );
  }
);

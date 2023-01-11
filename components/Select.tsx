/** @jsxImportSource theme-ui */
import { PropsWithChildren, ReactNode, forwardRef } from "react";
import * as Select from "@radix-ui/react-select";
import { Label } from "@radix-ui/react-label";
import { ThemeUIStyleObject } from "theme-ui";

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
  sx?: ThemeUIStyleObject;
}

export function Trigger({ children, ...props }: PropsWithChildren<TriggerProps>): JSX.Element {
  return (
    <Select.Trigger {...props}>
      <Select.Value asChild>
        <div sx={{ width: "100%", "[disabled] &": { opacity: 0.7 }, transition: "opacity 0.1s" }}>
          {children}
        </div>
      </Select.Value>
      <Select.Icon asChild>
        <Icon
          name="chevronDown"
          size="1.2rem"
          sx={{
            ml: 2,
            color: "text",
            "[disabled] &": { opacity: 0.7 },
            transition: "transform 0.2s, opacity 0.1s",
            '[aria-expanded="true"] &': { transform: "rotate(180deg)" },
          }}
        />
      </Select.Icon>
    </Select.Trigger>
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
        border: "0.1rem solid",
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

export const Viewport = Select.Viewport;
export interface ItemProps extends PropsWithChildren<Select.SelectItemProps> {
  smallPL?: boolean;
  sx?: ThemeUIStyleObject;
}

export const Item = forwardRef<HTMLDivElement, ItemProps>(
  ({ children, smallPL, ...props }: ItemProps, ref): JSX.Element => {
    return (
      <Select.Item
        sx={{
          all: "unset",
          position: "relative",
          p: 2,
          pl: smallPL ? undefined : 5,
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
          <div sx={{ flex: 1, ml: 2 }}>{children}</div>
        </Select.ItemText>
      </Select.Item>
    );
  }
);

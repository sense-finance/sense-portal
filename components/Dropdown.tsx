/** @jsxImportSource theme-ui */
import { PropsWithChildren, ReactNode } from "react";
import {
  ListboxInput,
  ListboxButton,
  ListboxPopover,
  ListboxList,
  ListboxOption,
  ListboxButtonProps,
  ListboxPopoverProps,
  ListboxOptionProps,
  ListboxListProps,
} from "@reach/listbox";
import { Text, Flex, ThemeUIStyleObject } from "theme-ui";

import Icon from "@/components/Icon";

interface DropdownRootProps {
  title?: string | ReactNode;
  sx?: ThemeUIStyleObject;
}
function DropdownRoot({ title, children, ...props }: PropsWithChildren<DropdownRootProps>): JSX.Element {
  return (
    <Flex sx={{ alignItems: "center", ml: 2 }} {...props}>
      {title && <Text>{title}</Text>}
      {children}
    </Flex>
  );
}

interface DropdownOptionProps extends ListboxOptionProps {
  sx?: ThemeUIStyleObject;
}

function DropdownOption({ children, ...props }: PropsWithChildren<DropdownOptionProps>): JSX.Element {
  return (
    <ListboxOption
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
    </ListboxOption>
  );
}

interface DropdownProps extends ListboxButtonProps {
  defaultSelected?: boolean;
  sx?: ThemeUIStyleObject;
}

function DropdownButton({ defaultSelected = true, ...props }: DropdownProps): JSX.Element {
  return (
    <ListboxButton
      arrow={
        <Flex>
          <Icon
            name="chevronDown"
            size="1.2rem"
            sx={{
              color: "text",
              transition: "transform 0.2s",
              '[aria-expanded="true"] &': { transform: "rotate(180deg)" },
            }}
          />
        </Flex>
      }
      sx={{
        border: "none",
        outline: "none !important",
        cursor: "pointer",
        color: defaultSelected ? "highlightNeutral" : "mutedPrimary",
        opacity: 0.75,
      }}
      {...props}
    />
  );
}

interface DropdownPopoverProps extends ListboxPopoverProps {
  sx?: ThemeUIStyleObject;
}

function DropdownPopover({ children, ...props }: PropsWithChildren<DropdownPopoverProps>): JSX.Element {
  return (
    <ListboxPopover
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
    </ListboxPopover>
  );
}

interface DropdownListProps extends ListboxListProps {
  sx?: ThemeUIStyleObject;
}

function DropdownList({ children, ...props }: PropsWithChildren<DropdownListProps>): JSX.Element {
  return (
    <ListboxList sx={{ maxHeight: "24rem", overflowY: "auto" }} {...props}>
      {children}
    </ListboxList>
  );
}

const Input = ListboxInput;
const Root = DropdownRoot;
const Popover = DropdownPopover;
const List = DropdownList;
const Button = DropdownButton;
const Option = DropdownOption;

export { Root, Input, Popover, List, Button, Option };

/** @jsxImportSource theme-ui */
import { PropsWithChildren } from "react";
import * as RadixRadio from "@radix-ui/react-radio-group";

interface RadioItemProps extends RadixRadio.RadioGroupItemProps {
  value: string;
  selected: boolean;
}

type ItemProps = PropsWithChildren<RadioItemProps>;

function RadioItem({ value, selected, children, ...props }: ItemProps): JSX.Element {
  return (
    <RadixRadio.Item
      value={value}
      sx={{
        color: "text",
        py: 2,
        px: 3,
        border: "none",
        borderRadius: 0,
        fontSize: 0,
        ...(selected
          ? {
              backgroundColor: "highlightPrimary",
              "&:hover": {
                backgroundColor: "highlightPrimary",
              },
            }
          : {
              backgroundColor: "transparent",
              "&:disabled": {
                border: 0,
              },
              "&:hover": {
                bg: "unset",
                color: "primary",
                cursor: "pointer",
              },
            }),
      }}
      {...props}
    >
      {children}
    </RadixRadio.Item>
  );
}

type RootProps = PropsWithChildren<RadixRadio.RadioGroupProps>;

function RadioRoot({ children, ...props }: RootProps): JSX.Element {
  return (
    <RadixRadio.Root sx={{ variant: "tab.group" }} {...props}>
      {children}
    </RadixRadio.Root>
  );
}

const Root = RadioRoot;
const Item = RadioItem;

export { Root, Item };
export type { RootProps, ItemProps };

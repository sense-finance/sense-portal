/** @jsxImportSource theme-ui */
import { PropsWithChildren } from "react";
import * as RadixRadio from "@radix-ui/react-radio-group";
import { Flex } from "theme-ui";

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
              backgroundColor: "#D6EBFF",
              "&:hover": {
                backgroundColor: "#D6EBFF",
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
    <Flex
      sx={{
        border: "0.1rem solid",
        borderColor: "border",
        borderRadius: "small",
        justifyContent: "space-between",
      }}
    >
      <RadixRadio.Root sx={{ variant: "tab.group", borderBottom: "none" }} {...props}>
        {children}
      </RadixRadio.Root>
    </Flex>
  );
}

const Root = RadioRoot;
const Item = RadioItem;

export { Root, Item };
export type { RootProps, ItemProps };

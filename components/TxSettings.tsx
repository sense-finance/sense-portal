/** @jsxImportSource theme-ui */
import { Text, Flex, ThemeUIStyleObject } from "theme-ui";
import * as ToggleGroup from "@radix-ui/react-toggle-group";

import { TX_SLIPPAGES } from "@/lib/constants";
import Icon from "@/components/Icon";
import Popover from "@/components/Popover";

const selectedStyles = {
  backgroundColor: "highlightPrimary",
};

interface TxSettingsProp {
  slippage: number;
  onSlippageChange: (newSlippage: number) => void;
  slippages?: number[];
  sx?: ThemeUIStyleObject;
}

export function TxSettings({ slippage, onSlippageChange, slippages, ...props }: TxSettingsProp): JSX.Element {
  return (
    <Flex sx={{ alignItems: "center", justifyContent: "space-between" }} {...props}>
      <Text sx={{ fontSize: 1, fontWeight: "bold" }}>Transaction Settings</Text>
      <Popover
        modal={true}
        content={
          <TxSettingsPopover slippage={slippage} onSlippageChange={onSlippageChange} slippages={slippages} />
        }
      >
        <Icon name="gear" sx={{ verticalAlign: "middle", width: "1.9rem", height: "1.9rem" }} />
      </Popover>
    </Flex>
  );
}

export function TxSettingsPopover({
  slippage,
  onSlippageChange,
  slippages = TX_SLIPPAGES,
  ...props
}: TxSettingsProp): JSX.Element {
  return (
    <Flex {...props} sx={{ alignItems: "center" }}>
      <Text variant="caps">Slippage</Text>
      <ToggleGroup.Root
        type="single"
        value={slippage.toString()}
        sx={{ display: "flex", ml: 4 }}
        onValueChange={(value) => {
          if (value) onSlippageChange(Number.parseFloat(value));
        }}
      >
        {slippages.map((value) => {
          return (
            <ToggleGroup.Item
              key={value}
              sx={{
                variant: "buttons.primaryOutline",
                borderRadius: 0,
                p: 2,
                width: "5rem",
                justifyContent: "center",
                borderRightWidth: 0,
                "&:first-of-type": {
                  borderTopLeftRadius: "small",
                  borderBottomLeftRadius: "small",
                },
                "&:last-of-type": {
                  borderTopRightRadius: "small",
                  borderBottomRightRadius: "small",
                  borderRightWidth: "thin",
                },
                ...(slippage === value ? selectedStyles : {}),
              }}
              value={value.toString()}
            >{`${value}%`}</ToggleGroup.Item>
          );
        })}
      </ToggleGroup.Root>
    </Flex>
  );
}

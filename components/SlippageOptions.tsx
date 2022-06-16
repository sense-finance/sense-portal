/** @jsxImportSource theme-ui */
import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { Text, Flex, ThemeUIStyleObject } from "theme-ui";

import { TX_SLIPPAGES } from "@/lib/constants";

interface SlippageOptionsProps {
  slippage: number;
  onSlippageChange: (newSlippage: number) => void;
  slippages?: number[];
  sx?: ThemeUIStyleObject;
}

export default function SlippageOptions({
  slippage,
  onSlippageChange,
  slippages = TX_SLIPPAGES,
  ...props
}: SlippageOptionsProps): JSX.Element {
  return (
    <Flex sx={{ justifyContent: "space-between", alignItems: "center" }} {...props}>
      <Text>Slippage</Text>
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
                backgroundColor: slippage === value ? "highlightPrimary" : "transparent",
                borderRightWidth: 0,
                "&:first-of-type": {
                  borderTopLeftRadius: "medium",
                  borderBottomLeftRadius: "medium",
                },
                "&:last-of-type": {
                  borderTopRightRadius: "medium",
                  borderBottomRightRadius: "medium",
                  borderRightWidth: "thin",
                },
              }}
              value={value.toString()}
            >{`${value}%`}</ToggleGroup.Item>
          );
        })}
      </ToggleGroup.Root>
    </Flex>
  );
}

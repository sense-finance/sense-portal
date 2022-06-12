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
    <Flex sx={{ alignItems: "center" }} {...props}>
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
                backgroundColor: slippage === value ? "highlightPrimary" : "transparent",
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
              }}
              value={value.toString()}
            >{`${value}%`}</ToggleGroup.Item>
          );
        })}
      </ToggleGroup.Root>
    </Flex>
  );
}

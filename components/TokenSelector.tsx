import { BigNumber } from "bignumber.js";
import { Flex, Text, ThemeUIStyleObject } from "theme-ui";

import * as Select from "@/components/Select";
import Button from "@/components/Button";
import TokenIcon from "@/components/TokenIcon";
import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";

interface TokenSelectorProps {
  value: string | "default";
  tokens: { name: string; balance?: BigNumber; value: string }[];
  onChange: (value: string) => any;
  disabled?: boolean;
  hasDefault?: boolean;
  hideIcon?: boolean; // hide the icon on the dropdown button
  sx?: ThemeUIStyleObject;
}

export default function TokenSelector({
  tokens,
  value,
  hasDefault,
  onChange,
  hideIcon,
  disabled,
  ...props
}: TokenSelectorProps): JSX.Element {
  const selectedToken = tokens.find((t) => t.value === value);

  return (
    <Select.Root
      value={value}
      defaultValue={hasDefault ? "default" : tokens[0].value}
      onValueChange={onChange}
      trigger={
        <Button disabled={disabled}>
          {selectedToken ? (
            <>
              <Flex sx={{ alignItems: "center" }}>
                {hideIcon ? undefined : (
                  <TokenIcon
                    token={getTargetUnderlying(selectedToken.name) || selectedToken.name}
                    protocol={getTickerMetadata(selectedToken.name)?.icon}
                    scale={2}
                  />
                )}
                <Text sx={{ pl: 2, fontSize: 2, fontWeight: "body" }}>{selectedToken.name}</Text>
              </Flex>
            </>
          ) : (
            "Select"
          )}
        </Button>
      }
    >
      <Select.Content {...props}>
        <Select.Viewport sx={{ width: "fit-content" }}>
          {hasDefault ? <Select.Item value="default">Select</Select.Item> : undefined}
          {tokens.map((token) => (
            <Select.Item
              key={token.value}
              value={token.value}
              sx={{
                p: 2,
              }}
            >
              <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
                <Flex sx={{ alignItems: "center" }}>
                  <TokenIcon
                    token={getTargetUnderlying(token.name) || token.name}
                    protocol={getTickerMetadata(token.name)?.icon}
                    scale={2}
                  />
                  <Text sx={{ pl: 2, fontSize: 2, fontWeight: "body" }}>{token.name}</Text>
                </Flex>
                <Text sx={{ pl: 3 }}>{token.balance ? token.balance.toFormat(4) : "0.0000"}</Text>
              </Flex>
            </Select.Item>
          ))}
        </Select.Viewport>
      </Select.Content>
    </Select.Root>
  );
}

import { BigNumber } from "bignumber.js";
import { Flex, Text, ThemeUIStyleObject } from "theme-ui";

import * as Dropdown from "@/components/Dropdown";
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
    <Dropdown.Input
      value={value}
      defaultValue={hasDefault ? "default" : tokens[0].value}
      disabled={disabled}
      onChange={onChange}
    >
      <Dropdown.Button defaultSelected={!selectedToken}>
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
      </Dropdown.Button>
      <Dropdown.Popover {...props}>
        <Dropdown.List sx={{ width: "fit-content" }}>
          {hasDefault ? <Dropdown.Option value="default">Select</Dropdown.Option> : undefined}
          {tokens.map((token) => (
            <Dropdown.Option
              key={token.value}
              label={token.name}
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
            </Dropdown.Option>
          ))}
        </Dropdown.List>
      </Dropdown.Popover>
    </Dropdown.Input>
  );
}

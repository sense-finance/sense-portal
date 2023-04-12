/** @jsxImportSource theme-ui */
import { BigNumber } from "bignumber.js";
import { Flex, Text, ThemeUIStyleObject } from "theme-ui";

import * as Select from "@/components/Select";
import TokenIcon from "@/components/TokenIcon";
import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";
import Tooltip from "./Tooltip";

interface TokenSelectorProps {
  value: string | "default";
  tokens: { name: string; balance?: BigNumber; value: string }[];
  onChange: (value: string) => any;
  disabled?: boolean;
  hasDefault?: boolean;
  hideIcon?: boolean; // hide the icon on the dropdown button
  label?: string;
  sx?: ThemeUIStyleObject;
}

export default function TokenSelector({
  tokens,
  value,
  hasDefault,
  onChange,
  hideIcon,
  label,
  disabled,
  ...props
}: TokenSelectorProps): JSX.Element {
  const selectedToken = tokens.find((t) => t.value === value);

  const meta = selectedToken && getTickerMetadata(selectedToken.value);
  return (
    <Select.Root
      label={label}
      value={value}
      onValueChange={onChange}
      trigger={
        <Select.Trigger
          disabled={disabled}
          data-testid="token-selector-trigger"
          sx={{ variant: "forms.select.filter", px: 2, opacity: 0.75 }}
        >
          {selectedToken ? (
            <Flex sx={{ alignItems: "center" }}>
              {hideIcon ? undefined : (
                <TokenIcon
                  token={getTargetUnderlying(selectedToken.value) || selectedToken.value}
                  protocol={meta?.icon}
                  bgIcons={meta?.bgIcons}
                  bottomIcon={meta?.bottomIcon}
                  scale={2}
                />
              )}
              <Tooltip sx={{ variant: "tooltips.small" }} content={selectedToken.name}>
                <Text
                  data-testid="token-selector-text"
                  sx={{
                    display: "inline-block",
                    pl: 2,
                    fontSize: 2,
                    fontWeight: "body",
                    maxWidth: "8rem",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {selectedToken.name}
                </Text>
              </Tooltip>
            </Flex>
          ) : (
            <Text sx={{ all: "inherit", color: "highlightNeutral", opacity: "0.75" }}>Select</Text>
          )}
        </Select.Trigger>
      }
    >
      <Select.Content {...props}>
        <Select.Viewport>
          {hasDefault && (
            <Select.Item value="default" sx={{ pl: 5 }}>
              Select
            </Select.Item>
          )}
          {tokens.map((token) => (
            <Select.Item key={token.value} value={token.value} sx={{ p: 2 }}>
              <Flex sx={{ pl: 3, flex: 1, alignItems: "center", justifyContent: "space-between" }}>
                <Flex sx={{ alignItems: "center" }}>
                  <TokenIcon
                    token={getTargetUnderlying(token.value) || token.value}
                    protocol={getTickerMetadata(token.value)?.icon}
                    bgIcons={getTickerMetadata(token.value)?.bgIcons}
                    bottomIcon={getTickerMetadata(token.value)?.bottomIcon}
                    scale={2}
                  />
                  <Text sx={{ pl: 2, fontSize: 2, fontWeight: "body" }}>{token.name}</Text>
                </Flex>
                <Text sx={{ pl: 3, pr: 2 }}>{token.balance ? token.balance.toFormat(2) : "0.00"}</Text>
              </Flex>
            </Select.Item>
          ))}
        </Select.Viewport>
      </Select.Content>
    </Select.Root>
  );
}

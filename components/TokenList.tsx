/** @jsxImportSource theme-ui */
import { Flex, ThemeUIStyleObject } from "theme-ui";

import TokenIcon from "@/components/TokenIcon";
import { getTickerMetadata, getTargetUnderlying } from "@/lib/utils";
import Tooltip from "./Tooltip";

interface TokenListProps {
  tokens: { symbol: string; content?: string }[];
  scale?: number;
  offset?: number;
  sx?: ThemeUIStyleObject;
}

export function TokenList({ tokens, scale = 6.7, ...props }: TokenListProps): JSX.Element {
  return (
    <Flex sx={{ display: "inline-flex" }} {...props}>
      {tokens.map((token) => (
        <Tooltip
          key={token.symbol}
          side="bottom"
          content={token.content ?? token.symbol.toUpperCase()}
          sx={{ p: "0.6rem" }}
        >
          <TokenIcon
            token={getTargetUnderlying(token.symbol) || token.symbol}
            protocol={getTickerMetadata(token.symbol)?.icon}
            scale={scale}
          />
        </Tooltip>
      ))}
    </Flex>
  );
}

/** @jsxImportSource theme-ui */
import { Flex, ThemeUIStyleObject } from "theme-ui";

import TokenIcon from "@/components/TokenIcon";
import { getTickerMetadata, getTargetUnderlying } from "@/lib/utils";
import Tooltip from "./Tooltip";

interface TokenListProps {
  tokens: string[];
  scale?: number;
  offset?: number;
  sx?: ThemeUIStyleObject;
}

export function TokenList({ tokens, scale = 6.7, ...props }: TokenListProps): JSX.Element {
  return (
    <Flex {...props}>
      {tokens.map((token) => (
        <Tooltip key={token} side="bottom" content={token.toUpperCase()} sx={{ p: 2 }}>
          <TokenIcon
            token={getTargetUnderlying(token) || token}
            protocol={getTickerMetadata(token)?.icon}
            scale={scale}
          />
        </Tooltip>
      ))}
    </Flex>
  );
}

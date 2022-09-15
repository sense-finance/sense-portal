/** @jsxImportSource theme-ui */
import { Flex, ThemeUIStyleObject } from "theme-ui";

import TokenIcon from "@/components/TokenIcon";
import { getTickerMetadata, getTargetUnderlying } from "@/lib/utils";

interface TokenListProps {
  tokens: string[];
  scale?: number;
  sx?: ThemeUIStyleObject;
}

const OFFSET = 1;

export function TokenList({ tokens, scale = 6.7, ...props }: TokenListProps): JSX.Element {
  return (
    <Flex sx={{ position: "relative" }} {...props}>
      {tokens.map((token, idx) => (
        <TokenIcon
          key={token}
          token={getTargetUnderlying(token) || token}
          protocol={getTickerMetadata(token)?.icon}
          scale={scale}
          sx={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${idx * OFFSET}rem`,
            zIndex: tokens.length - idx,
          }}
        />
      ))}
    </Flex>
  );
}

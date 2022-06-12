/** @jsxImportSource theme-ui */
import { ReactNode } from "react";
import { Flex, Text, Box, Link as ThemeUILink } from "theme-ui";
import Link from "next/link";
import BigNumber from "bignumber.js";

import TokenIcon from "@/components/TokenIcon";
import { getTargetUnderlying, getTickerMetadata, targetToTicker } from "@/lib/utils";
import { getRatesDetailPath } from "@/lib/router";
import { Pool, SeriesInitialized } from "@/types/models";

interface PoolStatProps {
  title: ReactNode;
  value: ReactNode;
}
export function PoolStat({ title, value }: PoolStatProps): JSX.Element {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        fontSize: 1,
      }}
    >
      <Text sx={{ color: "highlightNeutral", textTransform: "uppercase", letterSpacing: "0.1rem" }}>
        {title}
      </Text>
      <Text>{value}</Text>
    </Box>
  );
}

export function SpaceName({ targetName }: { targetName: string }): JSX.Element {
  return (
    <Flex
      sx={{
        justifyContent: "flex-start",
        alignItems: "center",
      }}
    >
      <TokenIcon
        token={getTargetUnderlying(targetName) || targetName}
        protocol={getTickerMetadata(targetToTicker(targetName))?.icon}
        assetType="pt"
        scale={3}
        sx={{ mr: 3, mt: -1 }}
      />
      <Text sx={{ fontWeight: "normal", fontSize: 2, position: "relative", whiteSpace: "nowrap" }}>
        sP-{targetName} -{" "}
        <Link href={getRatesDetailPath(targetName)} passHref>
          <ThemeUILink
            variant="links.nostyle"
            sx={{
              color: "primary",
              display: "inline-block",
              cursor: "pointer",
              "&:hover": {
                color: "mutedPrimary",
              },
            }}
          >
            {targetName}
          </ThemeUILink>
        </Link>
      </Text>
    </Flex>
  );
}

export interface DialogProps {
  pool: Pool & { tvl?: BigNumber };
  series: SeriesInitialized;
  onDismiss: () => void;
}

/** @jsxImportSource theme-ui */
import { ReactNode } from "react";
import { Flex, Text, Box, Link as ThemeUILink, ThemeUIStyleObject } from "theme-ui";
import Link from "next/link";

import TokenIcon from "@/components/TokenIcon";
import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";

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

export function SpaceName({ target }: { target: string }): JSX.Element {
  return (
    <Flex
      sx={{
        justifyContent: "flex-start",
        alignItems: "center",
      }}
    >
      <TokenIcon
        token={getTargetUnderlying(target) ?? target}
        protocol={getTickerMetadata(target)?.icon}
        assetType="zero"
        scale={3}
        sx={{ mr: 3, mt: -1 }}
      />
      <Text sx={{ fontWeight: "normal", fontSize: 2, position: "relative", whiteSpace: "nowrap" }}>
        sP-{target} -{" "}
        <Link href={`/${getNetwork()}/rates/${target}`} passHref>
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
            {target}
          </ThemeUILink>
        </Link>
      </Text>
    </Flex>
  );
}

/** @jsxImportSource theme-ui */
import { ReactNode } from "react";
import { Flex, Text, Box } from "theme-ui";

import TokenIcon from "@/components/TokenIcon";
import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";

interface StatProps {
  title: ReactNode;
  value: ReactNode;
}
export function PoolStat({ title, value }: StatProps): JSX.Element {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        fontSize: 1,
      }}
    >
      <Text sx={{ color: "lighterGray", textTransform: "uppercase", letterSpacing: "0.1rem" }}>{title}</Text>
      <Text>{value}</Text>
    </Box>
  );
}

export function UserStat({ title, value }: StatProps): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column" }}>
      <Text sx={{ fontSize: 1, color: "lighterGray" }}>{title}</Text>
      <Text sx={{ fontSize: 4 }}>{value}</Text>
    </Flex>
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
        scale={3}
        sx={{ mr: 3, mt: -1 }}
      />
      <Text sx={{ fontWeight: "bold", fontSize: 2, position: "relative", whiteSpace: "nowrap" }}>
        z{target} - {target}
      </Text>
    </Flex>
  );
}

/** @jsxImportSource theme-ui */
import { ReactNode, PropsWithChildren } from "react";
import { Flex, Text, Box, ThemeUIStyleObject } from "theme-ui";

import TokenIcon from "@/components/TokenIcon";
import Tooltip, { TooltipProps } from "@/components/Tooltip";
import Icon from "@/components/Icon";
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

interface NodeWithTooltipProps extends TooltipProps {
  content: ReactNode;
  sx?: ThemeUIStyleObject;
}

export function NodeWithTooltip({
  children,
  content,
  ...props
}: PropsWithChildren<NodeWithTooltipProps>): JSX.Element {
  return (
    <Flex sx={{ alignItems: "center" }}>
      {children}
      <Tooltip
        side="right"
        content={content}
        sx={{
          width: 7,
          lineHeight: "default",
          borderRadius: "medium",
        }}
        {...props}
      >
        <Icon name="info" sx={{ ml: 2, fill: "currentColor" }} />
      </Tooltip>
    </Flex>
  );
}

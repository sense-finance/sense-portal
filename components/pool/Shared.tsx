/** @jsxImportSource theme-ui */
import type { PropsWithChildren, ReactNode } from "react";
import { Flex, Text, Link as ThemeUILink, ThemeUIStyleObject } from "theme-ui";
import Link from "next/link";
import BigNumber from "bignumber.js";

import TokenIcon from "@/components/TokenIcon";
import ExternalLink from "@/components/ExternalLink";
import { formatTargetSymbol, getTargetUnderlying, getTickerMetadata, targetToTicker } from "@/lib/utils";
import { getRatesDetailPath } from "@/lib/router";
import { Pool, SeriesInitialized } from "@/types/models";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";

interface PoolStatProps {
  title: ReactNode;
  value: ReactNode;
}

export function PoolStat({ title, value }: PoolStatProps): JSX.Element {
  return (
    <Flex
      sx={{
        alignItems: "center",
        justifyContent: "space-between",
        lineHeight: "condensed",
      }}
    >
      <Text
        sx={{
          color: "highlightNeutral",
          textTransform: "uppercase",
          letterSpacing: "0.1rem",
          fontSize: 0,
          fontWeight: "bold",
        }}
      >
        {title}
      </Text>
      <Text sx={{ fontFamily: "heading", fontSize: 1 }}>{value}</Text>
    </Flex>
  );
}

interface TokenIconWithNameProps {
  targetName: string;
  size?: number;
  mr?: number;
  fontSize?: number;
  assetType?: "pt" | "yt";
  prefix?: string;
  sx?: ThemeUIStyleObject;
}

export function TokenIconWithName({
  targetName,
  assetType,
  size = 3,
  mr = 3,
  fontSize = 2,
  prefix,
  ...props
}: TokenIconWithNameProps): JSX.Element {
  const meta = getTickerMetadata(targetToTicker(targetName));
  return (
    <Flex
      sx={{
        justifyContent: "flex-start",
        alignItems: "center",
      }}
      {...props}
    >
      <TokenIcon
        token={getTargetUnderlying(targetName) || targetName}
        protocol={meta?.icon}
        bgIcons={
          assetType ? (meta && meta.bgIcons ? [...meta.bgIcons, assetType] : [assetType]) : meta?.bgIcons
        }
        bottomIcon={meta?.bottomIcon}
        scale={size}
        sx={{ mr, alignSelf: "center" }}
      />
      <Text sx={{ fontWeight: "normal", fontSize, position: "relative", whiteSpace: "nowrap" }}>
        {prefix}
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
            {formatTargetSymbol(targetName)}
          </ThemeUILink>
        </Link>
      </Text>
    </Flex>
  );
}

interface SpaceNameProps {
  targetName: string;
  size?: number;
  mr?: number;
  fontSize?: number;
  sx?: ThemeUIStyleObject;
}

export function SpaceName({ targetName, ...props }: SpaceNameProps): JSX.Element {
  return (
    <TokenIconWithName
      targetName={targetName}
      assetType="pt"
      prefix={`sP-${formatTargetSymbol(targetName)} - `}
      {...props}
    />
  );
}

export interface DialogProps {
  pool: Pool & { tvl?: BigNumber };
  series: SeriesInitialized;
  sx?: ThemeUIStyleObject;
}

interface AddressInfo {
  address: string;
  title: string;
}

export function Addresses({ addresses }: { addresses: AddressInfo[] }): JSX.Element {
  return (
    <>
      {addresses.map((address) => (
        <Flex key={address.address} sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Text
            sx={{
              color: "highlightNeutral",
              textTransform: "uppercase",
              letterSpacing: "0.1rem",
              fontSize: 0,
              fontWeight: "bold",
            }}
          >
            {address.title}
          </Text>

          <ExternalLink
            href={getEtherscanLink(getNetwork(), address.address, "address")}
            sx={{
              color: "primary",
              borderRadius: "medium",
              transition: "background-color 0.2s ease",
              textTransform: "uppercase",
              "&:hover": {
                backgroundColor: "muted",
              },
            }}
          >
            Open
          </ExternalLink>
        </Flex>
      ))}
    </>
  );
}

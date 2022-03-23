/** @jsxImportSource theme-ui */
import { Box, Flex, Text, Progress, ThemeUIStyleObject } from "theme-ui";
import BigNumber from "bignumber.js";

import Tooltip from "@/components/Tooltip";
import Icon from "@/components/Icon";
import { SeriesInitialized } from "@/types/models";
import { bigNumberKFormat } from "@/lib/utils";
import { useScale } from "../lib/hooks";

// Right now, the issuance cap is an arbitrarily large number, so we don't need
// show it. This number is arbitrarily large as well, so we only show the cap if it
// makes sense.
const TEN_TRILLION = 10_000_000_000_000;

function IssuanceCapLayout({ children, ...props }): JSX.Element {
  return (
    <Box px={4} py={2} sx={{ borderRadius: "medium", backgroundColor: "highlightPrimary" }} {...props}>
      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <Text variant="caps" sx={{ fontSize: 2 }}>
          Guarded Launch Cap
        </Text>

        <Tooltip
          side="top"
          content="The Sense Protocol is currently under a guarded launch. The amount of Principal & Yield Tokens that can be issued is limited. Users will not be able to swap for YTs or add liquidity after a series cap has been reached. However, Principal Tokens can still be swapped after hitting the cap."
        >
          <Icon name="info" sx={{ fill: "currentColor", display: "inline-flex", verticalAlign: "sub" }} />
        </Tooltip>
      </Flex>
      {children}
    </Box>
  );
}

interface IssuanceProgressProps {
  series?: SeriesInitialized;
  cap?: BigNumber;
  token?: {
    name: string;
  };
}

function IssuanceProgress({ series, token, cap }: IssuanceProgressProps): JSX.Element {
  const { scale } = useScale(series);
  const tokenIsTarget = token?.name === series?.targetName;

  const balance = tokenIsTarget
    ? series?.targetBalance
    : series?.targetBalance?.times(scale ?? new BigNumber(0));
  const _cap = tokenIsTarget ? cap : cap?.times(scale ?? new BigNumber(0));
  console.log(series?.cap?.toString(), balance?.toString(), _cap?.toString());

  return (
    <>
      <Flex sx={{ mt: 3, justifyContent: "space-between", alignItems: "center" }}>
        <Text sx={{ fontSize: 1 }}>Issued</Text>
        <Text sx={{ fontSize: 1 }}>Cap</Text>
      </Flex>

      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <p sx={{ m: 0, pr: 3, color: "primary" }}>
          {bigNumberKFormat(balance ?? new BigNumber(0))} {token?.name ?? ""}
        </p>
        <Progress value={balance?.toNumber()} max={_cap?.toNumber()} sx={{ backgroundColor: "background" }}>
          {_cap?.toFormat()}
        </Progress>
        <p sx={{ m: 0, pl: 3, color: "primary", textAlign: "right" }}>
          {bigNumberKFormat(_cap ?? new BigNumber(0))} {token?.name ?? ""}
        </p>
      </Flex>
    </>
  );
}

interface IssuanceCapProps {
  series?: SeriesInitialized;
  sx?: ThemeUIStyleObject;
  token?: {
    name: string;
  };
}

export default function IssuanceCap({ series, token, ...props }: IssuanceCapProps): JSX.Element | null {
  return series && token && series.cap?.isLessThan(new BigNumber(TEN_TRILLION)) ? (
    <IssuanceCapLayout {...props}>
      <IssuanceProgress series={series} token={token} cap={series.cap} />
    </IssuanceCapLayout>
  ) : null;
}

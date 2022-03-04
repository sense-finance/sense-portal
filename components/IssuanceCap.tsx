/** @jsxImportSource theme-ui */
import { Box, Flex, Text, Progress, ThemeUIStyleObject } from "theme-ui";
import useSWR from "swr";
import BigNumber from "bignumber.js";

import Tooltip from "@/components/Tooltip";
import Icon from "@/components/Icon";
import { chainApi } from "@/lib/api";
import { SeriesInitialized } from "@/types/models";
import { useBalance } from "@/lib/hooks";
import globalLog from "@/lib/logger";
import { bigNumberKFormat } from "@/lib/utils";

const log = globalLog.getLogger("IssuanceCap.tsx");

// Right now, the issuance cap is an arbitrarily large number, so we don't need
// show it. This number is arbitrarily large as well, so we only show the cap if it
// makes sense.
const TEN_TRILLION = 10_000_000_000_000;

export function useIssuanceCap(series?: SeriesInitialized) {
  const response = useSWR(series ? `/cap/series/${series.adapter}/${series.maturity.unix()}/` : null, () => {
    if (!series) return new BigNumber(0);

    return chainApi.getAdapterCap(series);
  });

  if (response.error) log.error(response.error);

  return {
    cap: response.data,
    ...response,
  };
}

function IssuanceCapLayout({ children, ...props }): JSX.Element {
  return (
    <Box px={4} py={2} sx={{ borderRadius: "medium", backgroundColor: "highlightPrimary" }} {...props}>
      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <Text variant="caps" sx={{ fontSize: 2 }}>
          Guarded Launch Cap
        </Text>

        <Tooltip
          side="top"
          content="The Sense Protocol is currently under a guarded launch. The amount of Principal & Yield Tokens that can be issued is limited. Users will not be able to swap for claims or add liquidity after a series cap has been reached. However, Principal Tokens can still be swapped after hitting the cap."
        >
          <Icon name="info" sx={{ fill: "currentColor", display: "inline-flex", verticalAlign: "sub" }} />
        </Tooltip>
      </Flex>
      {children}
    </Box>
  );
}

interface IssuanceProgressProps {
  balance?: BigNumber;
  cap?: BigNumber;
}

function IssuanceProgress({ balance, cap }: IssuanceProgressProps): JSX.Element {
  return (
    <>
      <Flex sx={{ mt: 3, justifyContent: "space-between", alignItems: "center" }}>
        <Text sx={{ fontSize: 1 }}>Issued</Text>
        <Text sx={{ fontSize: 1 }}>Cap</Text>
      </Flex>

      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <p sx={{ m: 0, pr: 3, color: "primary" }}>{bigNumberKFormat(balance ?? new BigNumber(0))}</p>
        <Progress max={cap?.toFormat(0)} value={balance?.toFormat(3)} sx={{ backgroundColor: "background" }}>
          {cap?.toFormat()}
        </Progress>
        <p sx={{ m: 0, pl: 3, color: "primary" }}>{bigNumberKFormat(cap ?? new BigNumber(0))}</p>
      </Flex>
    </>
  );
}

interface IssuanceCapProps {
  series?: SeriesInitialized;
  sx?: ThemeUIStyleObject;
}

export default function IssuanceCap({ series, ...props }: IssuanceCapProps): JSX.Element | null {
  const { balance } = useBalance(series?.target, {
    name: "metaMask",
    address: series?.adapter ?? "",
    type: "",
  });
  const { cap } = useIssuanceCap(series);

  return balance && cap && cap?.isLessThan(new BigNumber(TEN_TRILLION)) ? (
    <IssuanceCapLayout {...props}>
      <IssuanceProgress balance={balance} cap={cap} />
    </IssuanceCapLayout>
  ) : null;
}

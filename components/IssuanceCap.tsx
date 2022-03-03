/** @jsxImportSource theme-ui */
import { Box, Flex, Text, Progress } from "theme-ui";
import useSWR from "swr";
import BigNumber from "bignumber.js";

import Tooltip from "@/components/Tooltip";
import Icon from "@/components/Icon";
import { chainApi } from "@/lib/api";
import { SeriesInitialized } from "@/types/models";
import { useBalance } from "@/lib/hooks";
import globalLog from "@/lib/logger";
import { bigNumberKFormat } from "../lib/utils";

const log = globalLog.getLogger("IssuanceCap.tsx");

// Right now, the issuance cap is an arbitrarily large number, so we don't need
// show it. This number is arbitrarily large as well, so we only show the cap if it
// makes sense.
const TEN_TRILLION = 10_000_000_000_000;

export function useIssuanceCap(series?: SeriesInitialized) {
  const response = useSWR(
    series ? `/cap/series/${series.adapter}/${series.maturity.unix()}/` : null,
    async () => {
      if (!series) return new BigNumber(0);

      return chainApi.getAdapterCap(series);
    }
  );

  if (response.error) log.error(response.error);

  return {
    cap: response.data,
    ...response,
  };
}

function IssuanceCapLayout({ children }): JSX.Element {
  return (
    <Box mt={4} px={4} py={2} sx={{ borderRadius: "medium", backgroundColor: "highlightPrimary" }}>
      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <Text variant="caps" sx={{ fontSize: 2 }}>
          Guarded Launch Cap
        </Text>

        <Tooltip side="top" content="Principal/Yield Tokens issued so far">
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
        <Text>Issued</Text>
        <Text>Cap</Text>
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
}

export default function IssuanceCap({ series }: IssuanceCapProps): JSX.Element | null {
  const { balance } = useBalance(series?.target, {
    name: "metaMask",
    address: series?.adapter ?? "",
    type: "",
  });
  const { cap } = useIssuanceCap(series);

  return cap?.isGreaterThan(new BigNumber(TEN_TRILLION)) ? null : (
    <IssuanceCapLayout>
      <p sx={{ mt: 3 }}></p>
      <IssuanceProgress balance={balance} cap={cap} />
    </IssuanceCapLayout>
  );
}

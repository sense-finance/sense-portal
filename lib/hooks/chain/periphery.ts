import { BigNumber } from "bignumber.js";
import useSWR from "swr";
import { ethers } from "ethers";

import { Address, SeriesInitialized } from "@/types/models";
import { dayjs } from "@/lib/dayjs";
import globalLog from "@/lib/logger";
import { getContract } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { TEN_SECONDS_MS } from "@/lib/constants";
import { generatePermit } from "@/lib/permit2";
import { getSellQuote } from "@/lib/api/quotes";
import useAccountsStore from "@/stores/accounts";

const log = globalLog.getLogger("hooks/chain/periphery.ts");

export function useMintPreview(
  series: SeriesInitialized | undefined,
  token: { address: Address; amount: BigNumber; decimals: BigNumber | number } | undefined
) {
  const { signer } = useAccountsStore.getState();

  const key =
    series && token
      ? `${series.adapter}-${series.maturity.unix()}/mint/${token.amount.toString()}/${token.address}`
      : null;
  const response = useSWR(
    key,
    async () => {
      if (!series || !token || token.amount.isZero() || !signer) return new BigNumber(0);
      const amountIn = bnToEthers(token.amount, token.decimals);

      const quoteEither = await getSellQuote({
        seriesTokens: { underlying: series.underlying, target: series.target },
        sellToken: token.address,
        sellAmount: amountIn.toString(),
      });

      const peripheryContract = await getContract("Periphery", true);
      const permit = await generatePermit({
        tokens: [token.address],
        amount: amountIn,
        spender: peripheryContract.address,
        signer,
      });

      log.debug(
        "Calling `periphery.callStatic.issue` with:",
        JSON.stringify({
          adapter: series.adapter,
          maturity: series.maturity.unix(),
          tBal: token.amount,
          receiver: ethers.constants.AddressZero,
          permit,
          quote: quoteEither.right,
        })
      );

      const issued = await peripheryContract.callStatic.issue(
        series.adapter,
        series.maturity.unix(),
        amountIn,
        ethers.constants.AddressZero,
        permit,
        quoteEither.right
      );

      log.debug(
        "`periphery.callStatic.issue` returned:",
        JSON.stringify({
          issued: issued.toString(),
        })
      );

      return ethersToBn(issued, token.decimals);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    issued: response.data,
    ...response,
  };
}

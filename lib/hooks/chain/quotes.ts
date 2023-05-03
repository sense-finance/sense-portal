import { BigNumber } from "bignumber.js";
import useSWR from "swr";
import { ethers } from "ethers";

import { Address } from "@/types/models";
import globalLog from "@/lib/logger";
import { TEN_SECONDS_MS } from "@/lib/constants";
import { getQuoteFromZeroEx } from "@/lib/api/quotes";
import type { QuoteResponse } from "@/lib/api/quotes";
import { right } from "@/lib/either";
import type { Either } from "@/lib/either";

const log = globalLog.getLogger("hooks/chain/quotes.ts");

export function useQuote(sellToken: Address, buyToken: Address, sellAmount?: BigNumber) {
  const key = sellAmount && !sellAmount.isZero() ? `${sellToken}/${buyToken}/${sellAmount.toString()}` : null;
  const response = useSWR(
    key,
    async (): Promise<Either<string, QuoteResponse>> => {
      if (!sellAmount || sellAmount.isZero() || [sellToken, buyToken].includes(ethers.constants.AddressZero))
        return right({} as QuoteResponse);

      log.debug(
        "Fetching quote:",
        JSON.stringify({
          sellToken,
          buyToken,
          sellAmount: sellAmount.toString(),
        })
      );

      const quoteResponse = await getQuoteFromZeroEx({
        sellToken,
        buyToken,
        sellAmount: sellAmount.toString(),
      });

      log.debug(
        "Got quote response:",
        JSON.stringify({
          quoteResponse,
        })
      );

      return quoteResponse;
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error ?? response.data?.left)
    log.error("useQuote: response error:", response.error ?? response.data?.left);

  return {
    quote: response.data?.right,
    ...response,
  };
}

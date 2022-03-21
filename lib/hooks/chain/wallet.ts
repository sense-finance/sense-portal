import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { TEN_SECONDS_MS, FIVE_SECONDS_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("hooks/chain/wallet.ts");

export function useWalletBalances(tokens: string[], address?: string) {
  const response = useSWR(
    address ? `${address}/balance/${tokens.join(",")}` : null,
    () => {
      if (!address) return {};
      return chainApi.getWalletBalance(tokens, address);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    balances: response.data,
    ...response,
  };
}

type BalanceTuple = [BigNumber, BigNumber];

export function useBalance(tokenAddress?: string, address?: string) {
  const response = useSWR<BalanceTuple>(
    address && tokenAddress ? `${address}/balance/${tokenAddress}` : null,
    async () => {
      if (!tokenAddress || !address) return [new BigNumber(0), new BigNumber(1)];
      return chainApi.getBalance(tokenAddress, address);
    }
  );

  if (response.error) log.error(response.error);

  const [balance, decimals] = response.data ?? [];

  return {
    balance,
    decimals,
    ...response,
  };
}

export function useTotalSupply(tokenAddress: string) {
  const response = useSWR<BigNumber>(tokenAddress, async () => chainApi.getTotalSupply(tokenAddress));

  if (response.error) log.error(response.error);

  return {
    totalSupply: response.data,
    ...response,
  };
}

export function useAllowance(tokenAddress?: string, address?: string) {
  const response = useSWR<[BigNumber, BigNumber]>(
    address && tokenAddress ? `${tokenAddress}/allowance/${address}` : null,
    async () => {
      if (!address || !tokenAddress) return [new BigNumber(0), new BigNumber(0)];
      return chainApi.getAllowance(tokenAddress, address);
    },
    { refreshInterval: (data) => (data?.[0].isZero() ? FIVE_SECONDS_MS : 0) }
  );

  if (response.error) log.error(response.error);

  const [allowance, decimals] = response.data || [];

  return {
    allowance,
    decimals,
    ...response,
  };
}

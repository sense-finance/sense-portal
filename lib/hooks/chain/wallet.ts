import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { Account } from "@/types/models";
import { findAddress } from "@/lib/contracts";
import { TEN_SECONDS_MS, FIVE_SECONDS_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { getNetwork } from "@/lib/network";

const log = globalLog.getLogger("hooks/chain/wallet.ts");

export function useWalletBalances(tokens: string[], user?: string) {
  const response = useSWR(
    user ? `${user}/balance/${tokens.join(",")}` : null,
    () => chainApi.getWalletBalance(tokens, user),
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    balances: response.data,
    ...response,
  };
}

type BalanceTuple = [BigNumber, BigNumber];

export function useBalanceByName(tokenName?: string, user?: Account) {
  const response = useSWR<BalanceTuple>(
    user && tokenName ? `${user}/balance/${tokenName}` : null,
    async () => {
      if (!tokenName) return [new BigNumber(0), new BigNumber(0)] as BalanceTuple;

      const tokenAddress = await findAddress(tokenName, getNetwork());
      return chainApi.getBalance(tokenAddress, user?.address);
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

export function useBalance(tokenAddress?: string, user?: Account) {
  const response = useSWR<BalanceTuple>(
    user && tokenAddress ? `${user}/balance/${tokenAddress}` : null,
    async () => {
      if (!tokenAddress) return [new BigNumber(0), new BigNumber(1)];
      return chainApi.getBalance(tokenAddress, user?.address);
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

export function useAllowance(tokenAddress?: string, user?: Account) {
  const response = useSWR<[BigNumber, BigNumber]>(
    user && tokenAddress ? `${tokenAddress}/allowance/${user?.address}` : null,
    async () => chainApi.getAllowance(user?.address ?? "", tokenAddress ?? ""),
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

export function useAllowanceByName(tokenName: string, user?: Account) {
  const response = useSWR<[BigNumber, BigNumber]>(
    user ? `${tokenName}/allowance/${user?.address}` : null,
    async () => {
      const tokenAddress = await findAddress(tokenName, getNetwork());
      return chainApi.getAllowance(user?.address || "", tokenAddress);
    }
  );

  if (response.error) log.error(response.error);

  const [allowance, decimals] = response.data || [];

  return {
    allowance,
    decimals,
    ...response,
  };
}

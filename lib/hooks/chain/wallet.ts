import { ethers } from "ethers";
import useSWR, { mutate } from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { TEN_SECONDS_MS, FIVE_SECONDS_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { useReducer } from "react";
import { findAddress, getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { getNetwork } from "@/lib/network";
import { ethersToBn } from "@/lib/bignumber";
import { Address } from "@/types/models";

const log = globalLog.getLogger("hooks/chain/wallet.ts");

export function useWalletBalances(tokens: string[], address?: string) {
  const response = useSWR<{ [name: string]: { balance: BigNumber; decimals: number } }>(
    address ? `${address}/balance/${tokens.join(",")}` : null,
    () => {
      if (!address) return {};
      return chainApi.getWalletBalance(tokens, address);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  function mutateBalances(...args: Parameters<typeof response.mutate>) {
    response.mutate(...args);
    for (const tokenAddr of tokens) {
      // UNIMPLEMENTED: eager update
      mutate(`${address}/balance/${tokenAddr}`);
    }
  }

  if (response.error) log.error(response.error);

  return {
    balances: response.data,
    ...response,
    mutate: mutateBalances,
  };
}

type BalanceTuple = [BigNumber, BigNumber];

export function useBalance(tokenAddress?: string, address?: string) {
  const response = useSWR<BalanceTuple>(
    address && tokenAddress ? `${address}/balance/${tokenAddress}` : null,
    async () => {
      if (!tokenAddress || !address) return [new BigNumber(0), new BigNumber(1)];
      return chainApi.getBalance(tokenAddress, address);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error("useBalance:", response.error);

  const [balance, decimals] = response.data ?? [];

  return {
    balance,
    decimals,
    ...response,
  };
}

export function useTotalSupply(tokenAddress?: string) {
  const response = useSWR<BigNumber>(tokenAddress ? `totalSupply/${tokenAddress}` : null, () => {
    if (!tokenAddress) return new BigNumber(0);
    return chainApi.getTotalSupply(tokenAddress);
  });

  if (response.error) log.error(response.error);

  return {
    totalSupply: response.data,
    ...response,
  };
}

export function useAllowance(
  token?: { address?: string; name?: string },
  accountAddress?: string,
  onApproveCallback?: () => void,
  contractInfo: { address?: string; abi: string } = { abi: "Periphery" }
) {
  const track = useTransactionsStore((state) => state.track);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const response = useSWR<[BigNumber, BigNumber]>(
    accountAddress && token && token.address ? `${token.address}/allowance/${accountAddress}` : null,
    async () => {
      if (!accountAddress || !token || !token.address) return [new BigNumber(0), new BigNumber(0)];
      return chainApi.getAllowance(token.address, accountAddress, contractInfo);
    },
    { refreshInterval: (data) => (data?.[0].isZero() ? FIVE_SECONDS_MS : 0) }
  );

  const approve = async () => {
    if (!token || !token.address || !accountAddress) return;
    toggleIsPending();

    const [tokenContract, contractAddress] = await Promise.all([
      getContractByAddressAndAbi(token.address, "Token", true),
      contractInfo.address ?? findAddress(contractInfo.abi, getNetwork()),
    ]);

    const [tokenDecimals, tokenName] = await Promise.all([
      tokenContract.decimals(),
      token.name ?? (await tokenContract.symbol()),
    ]);

    track(
      () => tokenContract.approve(contractInfo.address ?? contractAddress, ethers.constants.MaxUint256),
      `Authorize Sense to spend ${tokenName}.`,
      `Unable to authorize Sense to spend ${tokenName}.`,
      {
        mined: () => {
          response.mutate([ethersToBn(ethers.constants.MaxUint256, tokenDecimals), tokenDecimals]);
          if (onApproveCallback) onApproveCallback();
        },
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  if (response.error) log.error(response.error);

  const [allowance, decimals] = response.data || [];

  return {
    allowance,
    decimals,
    isPending,
    approve,
    ...response,
  };
}

interface UsePermit2AllowanceParams {
  token?: { address?: Address; name?: string };
  ownerAddress?: Address;
  spenderAbi: string;
  onApproveCallback?: () => void;
}

export function usePermit2Allowance({
  token,
  ownerAddress,
  spenderAbi,
  onApproveCallback,
}: UsePermit2AllowanceParams) {
  const response = useSWR<[BigNumber, BigNumber]>(
    ownerAddress && token && token.address
      ? `${token.address}/permit2-allowance/${ownerAddress}/${spenderAbi}`
      : null,
    async () => {
      if (!ownerAddress || !token || !token.address) return [new BigNumber(0), new BigNumber(0)];

      const spenderAddress = await findAddress(spenderAbi, getNetwork());
      console.log("spenderAddress", spenderAddress);
      return chainApi.getPermit2Allowance(token.address, ownerAddress, spenderAddress);
    },
    { refreshInterval: (data) => (data?.[0].isZero() ? FIVE_SECONDS_MS : 0) }
  );

  const track = useTransactionsStore((state) => state.track);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const approve = async () => {
    if (!token || !token.address || !ownerAddress) return;
    toggleIsPending();

    const maxUint160 = ethers.BigNumber.from("0xffffffffffffffffffffffffffffffffffffffff");
    // FIXME: Set a better expiration.
    const maxUint48 = ethers.BigNumber.from("0xffffffffffff");
    const [tokenContract, permit2Contract, spenderAddress] = await Promise.all([
      getContractByAddressAndAbi(token.address, "Token", true),
      getContract("Permit2", true),
      findAddress(spenderAbi, getNetwork()),
    ]);

    const [tokenDecimals, tokenName] = await Promise.all([
      tokenContract.decimals(),
      token.name ?? (await tokenContract.symbol()),
    ]);

    track(
      () => permit2Contract.approve(token.address, spenderAddress, maxUint160, maxUint48),
      `Authorize Permit2 to spend ${tokenName}.`,
      `Unable to authorize Permit2 to spend ${tokenName}.`,
      {
        mined: () => {
          response.mutate([ethersToBn(maxUint160, tokenDecimals), tokenDecimals]);
          if (onApproveCallback) onApproveCallback();
        },
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  if (response.error) log.error(response.error);

  const [allowance, decimals] = response.data || [];

  return {
    allowance,
    decimals,
    isPending,
    approve,
    ...response,
  };
}

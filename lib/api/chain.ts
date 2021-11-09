import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";
import { ethers } from "ethers";

import { SeriesInitialized } from "@/types/series";
import { getAdapter } from "@/lib/chaindata/utils";
import { getContract } from "@/lib/network";
import { URLParam } from "@/types/utils";

const getBalance = async (token: URLParam, user?: string): Promise<[ethers.BigNumber, ethers.BigNumber]> => {
  if (token) {
    const contract = await getContract(`${token}`);
    const [balance, decimals] = await Promise.all([contract.balanceOf(user), contract.decimals()]);
    return [balance, decimals];
  }

  return Promise.reject(`No token was provided to the getBalance function.`);
};

const getAllowance = async (token?: string, owner?: string, spender?: string): Promise<BigNumber> => {
  const contract = await getContract(`${token}`, true);
  const allowance = await contract.allowance(owner, spender);
  return allowance;
};

const getSwapRate = async (
  series: SeriesInitialized,
  fromToken: string,
  toToken: "zero" | "claim"
): Promise<ethers.BigNumber> => {
  const adapter = await getAdapter(fromToken);

  // Handle not finding an Adapter for `fromToken`.
  invariant(adapter !== null, `No adapter found for ${fromToken}.`);

  const targetToUnderlying = await adapter.callStatic.scale();
  const underlying = await adapter.underlying();
  const peripheryContract = await getContract("Periphery", true);
  const underlyingToAsset = await peripheryContract.price(underlying, series[toToken]);
  const swapRate: ethers.BigNumber = targetToUnderlying
    .mul(underlyingToAsset)
    .div(ethers.BigNumber.from((1e18).toString()));
  return swapRate;
};

const getSeries = async (target: URLParam): Promise<SeriesInitialized[]> => {
  const divider = await getContract("Divider");
  const targetContract = await getContract(`${target}`);
  const eventFilter = divider.filters.SeriesInitialized(null, null, null, null, null, targetContract.address);
  const series = await divider.queryFilter(eventFilter);
  return series.map((s) => s.decode?.(s.data, s.topics));
};

export default {
  getAllowance,
  getBalance,
  getSeries,
  getSwapRate,
};

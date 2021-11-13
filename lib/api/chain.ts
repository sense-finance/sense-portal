import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi } from "@/lib/network";
import { SeriesInitialized } from "@/types/series";
import { getAdapter } from "@/lib/chaindata/utils";
import { FALLBACK_DECIMALS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { Zero, Claim, Position } from "@/types/token";
import Account from "@/types/account";

export async function getSenseSupportedTargets(): Promise<Set<string>> {
  const series = await getSeries();
  const names = await Promise.all(
    series.map((s) => getContractByAddressAndAbi(s.target, "Token").then((t) => t.name()))
  );
  return new Set(names);
}

export async function getBalance(
  token: string,
  user?: string
): Promise<[ethers.BigNumber, ethers.BigNumber]> {
  if (!token) return Promise.reject(`No token was provided to the getBalance function.`);

  const contract = await getContract(`${token}`);
  const [balance, decimals] = await Promise.all([contract.balanceOf(user), contract.decimals()]);
  const dec = decimals ?? FALLBACK_DECIMALS;

  return [balance.div(ethers.BigNumber.from(10).pow(dec)), dec];
}

export async function getAllowance(
  accountAddress: string,
  tokenAddress: string
): Promise<[ethers.BigNumber, ethers.BigNumber]> {
  const [periphery, contract] = await Promise.all([
    getContract("Periphery"),
    getContractByAddressAndAbi(tokenAddress, "Token"),
  ]);
  const [allowance, decimals] = await Promise.all([
    contract.allowance(accountAddress, periphery.address),
    contract.decimals(),
  ]);
  return [allowance.div(ethers.BigNumber.from(10).pow(decimals)), decimals];
}

export async function approveAllowance(tokenAddress: string): Promise<any> {
  const periphery = await getContract("Periphery");
  const token = await getContractByAddressAndAbi(tokenAddress, "Token", true);

  return token.approve(periphery.address, ethers.constants.MaxUint256);
}

export async function getSwapRate(
  series: SeriesInitialized,
  fromToken: string,
  toToken: "zero" | "claim"
): Promise<ethers.BigNumber> {
  const adapter = await getAdapter(fromToken);

  // Handle not finding an Adapter for `fromToken`.
  invariant(adapter !== null, `No adapter found for ${fromToken}.`);

  const targetToUnderlying = await adapter.callStatic.scale();
  const underlying = await adapter.underlying();
  const peripheryContract = await getContract("Periphery");
  const underlyingToAsset = await peripheryContract.price(underlying, series[toToken]);
  const swapRate: ethers.BigNumber = targetToUnderlying
    .mul(underlyingToAsset)
    .div(ethers.BigNumber.from((1e18).toString()));
  return swapRate;
}

// Function to get the initialized series from the `Divider` contract.
// @param target -  the name of the target token, or leave empty for all series
//
// @returns Promise<SeriesInitialized[]> - the initialized series
export async function getSeries(target?: string): Promise<SeriesInitialized[]> {
  const divider = await getContract("Divider");
  const address = target ? (await getContract(target)).address : null;
  const eventFilter = divider.filters.SeriesInitialized(null, null, null, null, null, address);
  const series = await divider.queryFilter(eventFilter);
  return series.map((s) => s.decode?.(s.data, s.topics));
}

export async function getZero(
  account: Account,
  series: SeriesInitialized,
  targetName?: string
): Promise<Zero> {
  let tName = targetName ?? "";
  if (!targetName) {
    const target = await getContractByAddressAndAbi(series.target, "Token");
    tName = await target.name();
  }

  const [zero, adapter, periphery] = await Promise.all([
    getContractByAddressAndAbi(series.zero, "Token"),
    getContractByAddressAndAbi(series.adapter, "Adapter"),
    getContract("Periphery"),
  ]);
  const [zDecimals, zBalance, underlying] = await Promise.all([
    zero.decimals(),
    zero.balanceOf(account.address),
    adapter.underlying(),
  ]);
  const price = await periphery.price(underlying, series.zero);
  const balance = ethersToBn(zBalance, zDecimals);
  const impliedRate = new BigNumber(1).minus(ethersToBn(price, SENSE_FIXED_PRECISION)).times(100);

  return {
    kind: "zero",
    target: tName,
    maturity: dayjs.unix(series.maturity.toNumber()),
    balance,
    impliedRate,
    series,
    address: zero.address,
  };
}

export async function getClaim(
  account: Account,
  series: SeriesInitialized,
  targetName?: string
): Promise<Claim> {
  let tName = targetName ?? "";
  if (!targetName) {
    const target = await getContractByAddressAndAbi(series.target, "Token");
    tName = await target.name();
  }

  const claim = await getContractByAddressAndAbi(series.claim, "Claim");
  const [cDecimals, cBalance, rateResponse] = await Promise.all([
    claim.decimals(),
    claim.balanceOf(account.address),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
  ]);
  const balance = ethersToBn(cBalance, cDecimals);
  const rate = await rateResponse.json();
  const apy = rate.earn;

  return {
    kind: "claim",
    target: tName,
    maturity: dayjs.unix(series.maturity.toNumber()),
    balance,
    apy,
    series,
    address: claim.address,
  };
}

// Returns all positions owned by `account` on `series`.
// @param account - the account to fetch positions for
// @param series - the event emitted when the series was initalized
//
// @returns Promise<Position[]> - the positions
export async function getPositions(account: Account, series: SeriesInitialized): Promise<Position[]> {
  const target = await getContractByAddressAndAbi(series.target, "Token");
  const targetName = await target.name();

  const [claim, zero] = await Promise.all([
    getClaim(account, series, targetName),
    getZero(account, series, targetName),
  ]);
  const positions: Position[] = [];
  if (claim.balance.gt(0)) {
    positions.push(claim);
  }
  if (zero.balance.gt(0)) {
    positions.push(zero);
  }
  return positions;
}

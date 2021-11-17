import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, getNetwork, isTestchain } from "@/lib/network";
import { SeriesInitialized } from "@/types/series";
import { getAdapter } from "@/lib/chaindata/utils";
import { FALLBACK_DECIMALS, SENSE_FIXED_PRECISION, SupportedNetworks } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { Zero, Claim, Position } from "@/types/token";
import Account from "@/types/account";
import { resolveAddress } from "@/lib/chaindata/contracts";

// FIXME: This is correct if every year were 365 days.
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function getSenseSupportedTargets(): Promise<Set<string>> {
  const targets = await getSenseSupportedTargetAddresses();
  return new Set(Object.keys(targets));
}

export async function getSenseSupportedTargetAddresses(): Promise<{ [token: string]: string }> {
  const series = await getSeries();
  const names = await Promise.all(
    series.map((s) => getContractByAddressAndAbi(s.target, "Token").then((t) => t.name()))
  );
  return series.reduce((acc, series, i) => {
    acc[names[i]] = series.target;
    return acc;
  }, {});
}

export async function getWalletBalance(
  tokens: string[],
  user?: string
): Promise<{ [token: string]: BigNumber }> {
  if (!user) return {};

  const mockTokens = isTestchain(getNetwork()) ? await getSenseSupportedTargetAddresses() : {};
  const balances = await Promise.all(
    tokens.map((t) =>
      mockTokens[t]
        ? getBalance(mockTokens[t], user)
        : resolveAddress(t, SupportedNetworks.ETH_MAINNET).then((a) => getBalance(a, user))
    )
  );
  return balances.reduce((acc, [balance, _decimals], i) => {
    const symbol = tokens[i];
    acc[symbol] = balance;
    return acc;
  }, {});
}

export async function getBalance(tokenAddress: string, user?: string): Promise<[BigNumber, BigNumber]> {
  const contract = await getContractByAddressAndAbi(tokenAddress, "Token");
  const [balance, decimals] = await Promise.all([contract.balanceOf(user), contract.decimals()]);
  const bnBalance = ethersToBn(balance);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return [bnBalance.div(new BigNumber(10).pow(bnDec)), bnDec];
}

export async function getAllowance(
  accountAddress: string,
  tokenAddress: string
): Promise<[BigNumber, BigNumber]> {
  const [periphery, contract] = await Promise.all([
    getContract("Periphery"),
    getContractByAddressAndAbi(tokenAddress, "Token"),
  ]);
  const [allowance, decimals] = await Promise.all([
    contract.allowance(accountAddress, periphery.address),
    contract.decimals(),
  ]);

  const bnAllowance = ethersToBn(allowance);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return [bnAllowance.div(new BigNumber(10).pow(bnDec)), bnDec];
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
): Promise<BigNumber> {
  const adapter = await getAdapter(fromToken);

  // Handle not finding an Adapter for `fromToken`.
  invariant(adapter !== null, `No adapter found for ${fromToken}.`);
  const targetToUnderlying = await adapter.callStatic.scale();
  const underlying = await adapter.underlying();
  const peripheryContract = await getContract("Periphery");
  const underlyingToAsset = await peripheryContract.price(underlying, series[toToken]);

  const bnTTU = ethersToBn(targetToUnderlying);
  const bnUTA = ethersToBn(underlyingToAsset);
  // FIXME: That 18 shouldn't be hard-coded. We should get proper decimals.
  const swapRate = bnTTU.times(bnUTA).div(new BigNumber(10).pow(SENSE_FIXED_PRECISION));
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

function getAnnualDiscountRate(fv: number, pv: number, t: number): number {
  return (fv / pv) ** (1 / t) - 1;
}

export function getImpreciseImpliedRate(price: BigNumber, maturity: BigNumber): BigNumber {
  return new BigNumber(
    getAnnualDiscountRate(
      1,
      price.toNumber(),
      maturity.minus(dayjs().unix()).div(ONE_YEAR_SECONDS).toNumber()
    )
  ).times(100);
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

  const [zero, adapter, periphery, rateResponse] = await Promise.all([
    getContractByAddressAndAbi(series.zero, "Token"),
    getContractByAddressAndAbi(series.adapter, "Adapter"),
    getContract("Periphery"),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
  ]);
  const [zDecimals, zBalance, underlying] = await Promise.all([
    zero.decimals(),
    zero.balanceOf(account.address),
    adapter.underlying(),
  ]);

  const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
  const underlyingName = await underlyingContract.name();
  const price = await periphery.price(underlying, series.zero);

  const impreciseImpliedRate = getImpreciseImpliedRate(
    ethersToBn(price, SENSE_FIXED_PRECISION),
    ethersToBn(series.maturity)
  );

  const balance = ethersToBn(zBalance, zDecimals);
  const rate = await rateResponse.json();
  const apy = rate.earn;

  return {
    kind: "zero",
    target: tName,
    maturity: dayjs.unix(series.maturity.toNumber()),
    balance,
    apy,
    impreciseImpliedRate,
    series,
    address: zero.address,
    underlying: underlyingName,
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

  const [claim, adapter, periphery] = await Promise.all([
    getContractByAddressAndAbi(series.claim, "Claim"),
    getContractByAddressAndAbi(series.adapter, "Adapter"),
    getContract("Periphery"),
  ]);
  const [cDecimals, cBalance, underlying, rateResponse] = await Promise.all([
    claim.decimals(),
    claim.balanceOf(account.address),
    adapter.underlying(),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
  ]);

  const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
  const underlyingName = await underlyingContract.name();
  const balance = ethersToBn(cBalance, cDecimals);

  const price = await periphery.price(underlying, series.zero);
  const impreciseImpliedRate = getImpreciseImpliedRate(
    ethersToBn(price, SENSE_FIXED_PRECISION),
    ethersToBn(series.maturity)
  );
  const rate = await rateResponse.json();
  const apy = rate.earn;

  return {
    kind: "claim",
    target: tName,
    maturity: dayjs.unix(series.maturity.toNumber()),
    balance,
    apy,
    impreciseImpliedRate,
    series,
    address: claim.address,
    underlying: underlyingName,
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

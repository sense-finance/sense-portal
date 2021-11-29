import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import { SeriesInitialized } from "@/types/series";
import { getAdapter, getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { getNetwork } from "@/lib/network";
import { FALLBACK_DECIMALS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { Claim, Position } from "@/types/token";
import Account from "@/types/account";

// FIXME: This is correct if every year were 365 days.
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function getSenseSupportedTargets(): Promise<Set<string>> {
  const series = await getSeries();
  const names = await Promise.all(
    series.map((s) => getContractByAddressAndAbi(s.target, "Token").then((t) => t.name()))
  );
  return new Set(names);
}

export async function getWalletBalance(
  tokens: string[],
  user?: string
): Promise<{ [token: string]: BigNumber }> {
  if (!user) return {};

  const network = getNetwork();
  const balances = await Promise.all(
    tokens.map((t) => findAddress(t, network).then((a) => getBalance(a, user)))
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
  const [underlying, targetToUnderlying, peripheryContract] = await Promise.all([
    adapter.underlying(),
    adapter.callStatic.scale(),
    getContract("Periphery"),
  ]);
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
  const address = target ? await findAddress(target, getNetwork()) : null;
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

export async function getAccruedYield(claim: Claim): Promise<[BigNumber, BigNumber]> {
  const [claimContract, adapter] = await Promise.all([
    getContractByAddressAndAbi(claim.address, "Claim", true),
    getContractByAddressAndAbi(claim.series.adapter, "BaseAdapter"),
  ]);

  const [accruedYield, targetToUnderlying] = await Promise.all([
    claimContract.callStatic.collect(),
    adapter.callStatic.scale(),
  ]);

  const bnAccruedYield = ethersToBn(accruedYield);
  // TODO: We may have to adjust the precision of the accrued yield. i.e. divide by the precision of "target".
  return [bnAccruedYield, bnAccruedYield.times(ethersToBn(targetToUnderlying))];
}

async function getPosition(
  kind: "zero" | "claim",
  account: Account,
  series: SeriesInitialized,
  targetName: string
): Promise<Position> {
  const [position, adapter, periphery] = await Promise.all([
    getContractByAddressAndAbi(series[kind], "Token"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
    getContract("Periphery"),
  ]);
  const [cDecimals, cBalance, underlying, rateResponse] = await Promise.all([
    position.decimals(),
    position.balanceOf(account.address),
    adapter.underlying(),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
  ]);

  const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
  const [underlyingName, price, rate] = await Promise.all([
    underlyingContract.name(),
    periphery.price(underlying, series.zero),
    rateResponse.json(),
  ]);
  const balance = ethersToBn(cBalance, cDecimals);
  const apy = rate.earn;
  const impreciseImpliedRate = getImpreciseImpliedRate(
    ethersToBn(price, SENSE_FIXED_PRECISION),
    ethersToBn(series.maturity)
  );

  return {
    kind,
    target: targetName,
    maturity: dayjs.unix(series.maturity.toNumber()),
    balance,
    apy,
    impreciseImpliedRate,
    series,
    address: position.address,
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
    getPosition("claim", account, series, targetName),
    getPosition("zero", account, series, targetName),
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

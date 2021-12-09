import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import invariant from "tiny-invariant";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { SeriesInitialized, Position, Account, Pool, Claim } from "@/types/models";
import { getNetwork, getProvider } from "@/lib/network";
import { FALLBACK_DECIMALS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";

// FIXME: This is correct if every year were 365 days.
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function getPools(series: SeriesInitialized[]): Promise<Pool[]> {
  const [vault, spaceFactory] = await Promise.all([getContract("Vault"), getContract("SpaceFactory")]);
  const poolContracts = await Promise.all(
    series.map((s) =>
      spaceFactory
        .pools(s.adapter, s.maturity.unix())
        .then((addr: string) => getContractByAddressAndAbi(addr, "IBasePool"))
    )
  );
  const pools = await Promise.all(
    poolContracts.map(async (pool, i) => {
      const id = await pool.getPoolId();
      const tokenBalances = await vault.getPoolTokens(id);
      const s = series[i];
      const zIndex = tokenBalances.tokens.findIndex((t: string) => t.toLowerCase() === s.zero.toLowerCase());
      invariant(zIndex !== -1, "Could not find token that matches zero in pool");
      const tIndex = 1 - zIndex;
      const target = await getContractByAddressAndAbi(s.target, "Token");
      const zero = await getContractByAddressAndAbi(s.zero, "Token");
      const [targetName, targetDecimals, zeroDecimals] = await Promise.all([
        target.name(),
        target.decimals(),
        zero.decimals(),
      ]);
      const targetBalance = ethersToBn(tokenBalances.balances[tIndex], targetDecimals);
      const zeroBalance = ethersToBn(tokenBalances.balances[zIndex], zeroDecimals);
      const price = await fetch(`/api/v0.1/rates/${targetName}/latest`);
      let tvl: BigNumber | undefined = undefined;
      if (price.ok) {
        const body = await price.json();
        // FIXME: not correct, because we still need to multiply zeroBalance
        // by the spot price.
        tvl = zeroBalance.plus(targetBalance).times(body.price);
      }
      return {
        id,
        targetName,
        series: s,
        tvl,
      };
    })
  );
  return pools;
}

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

export async function getClaimPriceInTarget(series: SeriesInitialized): Promise<BigNumber> {
  const [claimsIssuedPerTarget, targetPerZero] = await Promise.all([
    getClaimsIssuedPerTarget(series),
    getZeroPriceInTarget(series),
  ]);
  // let c := (1 - fee) * scale = claimsIssuedPerTarget
  // 1 target = c claims + c zeros
  // 1 / c target = 1 claims + 1 zeros
  // 1 zero sells for targetPerZero targets, so: 1 / c target = 1 claims + targetPerZero target
  // 1 / c - targetPerZero target = (1 - c * targetPerZero) / c target = 1 claims
  // 1 target = (c / (1 - c * targetPerZero)) claims
  const claimPerTarget = claimsIssuedPerTarget.div(
    new BigNumber(1).minus(claimsIssuedPerTarget.times(targetPerZero))
  );
  return claimPerTarget;
}

export async function getTargetPriceInClaims(series: SeriesInitialized): Promise<BigNumber> {
  const [targetPerCombine, targetPerZero] = await Promise.all([
    getTargetPerZeroAndClaimCombined(series),
    getZeroPriceInTarget(series),
  ]);
  return targetPerCombine.minus(targetPerZero);
}

export async function getTargetPriceInZeros(series: SeriesInitialized): Promise<BigNumber> {
  return getZeroPrice(series, series.zero, series.target);
}

export async function getZeroPriceInTarget(series: SeriesInitialized): Promise<BigNumber> {
  return getZeroPrice(series, series.zero, series.target);
}

export async function getZeroPrice(series: SeriesInitialized, tokenIn: string, tokenOut: string) {
  const [spaceFactory, vault] = await Promise.all([getContract("SpaceFactory"), getContract("Vault")]);
  const spaceAddr = await spaceFactory.pools(series.adapter, series.maturity.unix());
  const space = await getContractByAddressAndAbi(spaceAddr, "Space");
  const poolId = await space.getPoolId();
  const { balances, tokens } = await vault.getPoolTokens(poolId);
  const inIndex = tokens.findIndex((t) => t === tokenIn);
  const amountIn = ethers.utils.parseEther("0.001");
  const request = {
    kind: 0, // 0 corresponds to the `GIVEN_IN` swap type
    tokenIn: tokenIn,
    tokenOut: tokenOut,
    amount: amountIn,
    poolId,
    // Space doesn't directly use any of the following data from `SwapRequest`,
    // so the values don't matter as much, but we need to fill them so that
    // ethers can encode the params correctly
    lastChangeBlock: 0,
    from: ethers.constants.AddressZero,
    to: ethers.constants.AddressZero,
    userData: "0x",
  };

  const _reservesTokenIn = balances[inIndex];
  const _reservesTokenOut = balances[1 - inIndex];
  const amountOut = await space.callStatic.onSwap(request, _reservesTokenIn, _reservesTokenOut);

  return ethersToBn(amountOut).div(ethersToBn(amountIn));
}

// Returns the amount of claims issued per target, after fees
export async function getClaimsIssuedPerTarget(series: SeriesInitialized) {
  const divider = await getContract("Divider");
  const targetIn = ethers.utils.parseEther("1");
  const claimsOut = await divider.callStatic.issue(series.adapter, series.maturity.unix(), targetIn);
  return ethersToBn(claimsOut).div(ethersToBn(targetIn));
}

// Returns the amount of target after combining 1 claim and 1 zero, afer fees.
export async function getTargetPerZeroAndClaimCombined(series: SeriesInitialized) {
  const divider = await getContract("Divider");
  const tokenIn = ethers.utils.parseEther("1");
  const targetOut = await divider.callStatic.combine(series.adapter, series.maturity.unix(), tokenIn);
  return ethersToBn(targetOut).div(ethersToBn(tokenIn));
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
  return series.map((s) => {
    const d = s.decode?.(s.data, s.topics);
    return { ...d, maturity: dayjs.unix(d.maturity.toNumber()) };
  });
}

function getAnnualDiscountRate(fv: number, pv: number, t: number): number {
  return (fv / pv) ** (1 / t) - 1;
}

export function getImpreciseImpliedRate(pv: BigNumber, fv: BigNumber, maturity: dayjs.Dayjs): BigNumber {
  return new BigNumber(
    getAnnualDiscountRate(fv.toNumber(), pv.toNumber(), (maturity.unix() - dayjs().unix()) / ONE_YEAR_SECONDS)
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

async function calculatePurchasePriceZeros(
  series: SeriesInitialized,
  account: Account,
  decimals: number
): Promise<BigNumber> {
  const [periphery, spaceFactory] = await Promise.all([
    getContract("Periphery"),
    getContract("SpaceFactory"),
  ]);
  const spaceAddr = await spaceFactory.pools(series.adapter, series.maturity.unix());
  const space = await getContractByAddressAndAbi(spaceAddr, "Space");
  const poolId = await space.getPoolId();
  const swapToHash = periphery.interface.getSighash("swapTargetForZeros");
  const swapFromHash = periphery.interface.getSighash("swapZerosForTarget");
  // ethers seems to encode bytes4 (Swapped.sig) incorrectly by right-aligning
  // the topic instead of left-aligning, which means that it fails to find any
  // events. This is a stop-gap solution until a fix is implemented in ethers.
  const buysEventFilter = periphery.filters.Swapped(
    account.address,
    poolId,
    null,
    null,
    null,
    null,
    swapToHash.padEnd(66, "0")
  );
  const buys = await periphery.queryFilter(buysEventFilter);
  const sellsEventFilter = periphery.filters.Swapped(
    account.address,
    poolId,
    null,
    null,
    null,
    null,
    swapFromHash.padEnd(66, "0")
  );
  const sells = await periphery.queryFilter(sellsEventFilter);
  const amountsIn = buys
    .map((s) => s.args && ethersToBn(s.args.amountIn, decimals))
    .filter((s) => !!s) as BigNumber[];
  const amountsOut = sells
    .map((s) => s.args && ethersToBn(s.args.amountOut, decimals))
    .filter((s) => !!s) as BigNumber[];
  const totalAmountIn = amountsIn.reduce((acc, a) => acc.plus(a), new BigNumber(0));
  const totalAmountOut = amountsOut.reduce((acc, a) => acc.plus(a), new BigNumber(0));

  return totalAmountIn.minus(totalAmountOut);
}

async function calculatePurchasePriceClaims(
  series: SeriesInitialized,
  account: Account,
  decimals: number
): Promise<BigNumber> {
  const [periphery, spaceFactory, adapter] = await Promise.all([
    getContract("Periphery"),
    getContract("SpaceFactory"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const spaceAddr = await spaceFactory.pools(series.adapter, series.maturity.unix());
  const space = await getContractByAddressAndAbi(spaceAddr, "Space");
  const poolId = await space.getPoolId();
  const swapToHash = periphery.interface.getSighash("swapTargetForClaims");
  const swapFromHash = periphery.interface.getSighash("swapClaimsForTarget");
  const buysEventFilter = periphery.filters.Swapped(
    account.address,
    poolId,
    null,
    null,
    null,
    null,
    swapToHash.padEnd(66, "0")
  );
  const buys = await periphery.queryFilter(buysEventFilter);
  const amountsInUnderlying = buys
    .map((s) => s.args && ethersToBn(s.args.amountIn, decimals))
    .filter((s) => !!s) as BigNumber[];
  const scales = await Promise.all(buys.map((s) => adapter.callStatic.scale({ blockTag: s.blockNumber })));
  const fee = ethersToBn(await adapter.getIssuanceFee(), SENSE_FIXED_PRECISION);
  const amountsInTarget = amountsInUnderlying.map((v, index) =>
    v.div(ethersToBn(scales[index], SENSE_FIXED_PRECISION)).div(new BigNumber(1).minus(fee))
  );
  const amountsRefunded = buys
    .map((s) => s.args && ethersToBn(s.args.amountOut, decimals))
    .filter((s) => !!s) as BigNumber[];

  const sellsEventFilter = periphery.filters.Swapped(
    account.address,
    poolId,
    null,
    null,
    null,
    null,
    swapFromHash.padEnd(66, "0")
  );
  const sells = await periphery.queryFilter(sellsEventFilter);
  const amountsOut = sells
    .map((s) => s.args && ethersToBn(s.args.amountOut, decimals))
    .filter((s) => !!s) as BigNumber[];
  const totalAmountIn = amountsInTarget.reduce((acc, a) => acc.plus(a), new BigNumber(0));
  const totalAmountRefunded = amountsRefunded.reduce((acc, a) => acc.plus(a), new BigNumber(0));
  const totalAmountOut = amountsOut.reduce((acc, a) => acc.plus(a), new BigNumber(0));

  return totalAmountIn.minus(totalAmountOut).minus(totalAmountRefunded);
}

async function getPosition(
  kind: "zero" | "claim",
  account: Account,
  series: SeriesInitialized,
  targetName: string
): Promise<Position | undefined> {
  const [position, adapter] = await Promise.all([
    getContractByAddressAndAbi(series[kind], "Token"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const [decimals, _balance, underlying, _scale, rateResponse] = await Promise.all([
    position.decimals(),
    position.balanceOf(account.address),
    adapter.underlying(),
    adapter.callStatic.scale(),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
  ]);

  if (_balance.lte(0)) return undefined;
  const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
  const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
  const [underlyingName, rate] = await Promise.all([underlyingContract.name(), rateResponse.json()]);
  const balance = ethersToBn(_balance, decimals);
  const apy = rate.earn;
  const targetPerToken = await (kind === "zero"
    ? getTargetPriceInZeros(series)
    : getTargetPriceInClaims(series));
  const totalSellPriceInUnderlying = targetPerToken.times(balance).times(scale);

  const totalPurchasePrice = await (kind === "zero"
    ? calculatePurchasePriceZeros(series, account, decimals)
    : calculatePurchasePriceClaims(series, account, decimals));
  const totalPricePurchasedInUnderlying = totalPurchasePrice.times(scale);

  return {
    kind,
    target: targetName,
    underlying: underlyingName,
    maturity: series.maturity,
    series,
    apy,
    totalSellPriceInUnderlying,
    totalPricePurchasedInUnderlying,
    balanceInUnderlying: balance.times(scale),
    balance,
    address: position.address,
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
  if (claim) {
    positions.push(claim);
  }
  if (zero) {
    positions.push(zero);
  }

  return positions;
}

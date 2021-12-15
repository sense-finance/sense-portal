import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import invariant from "tiny-invariant";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { filterEventsBySender } from "@/lib/api/utils";
import { SeriesInitialized, Position, Account, Pool, Claim, Zero, LPShare } from "@/types/models";
import { getNetwork } from "@/lib/network";
import { FALLBACK_DECIMALS, ONE_YEAR_SECONDS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn, bnToEthers, sum } from "@/lib/bignumber";

export async function getPool(series: SeriesInitialized): Promise<Pool> {
  const [spaceFactory, vault] = await Promise.all([getContract("SpaceFactory"), getContract("Vault")]);
  const pool = await spaceFactory
    .pools(series.adapter, series.maturity.unix())
    .then((addr: string) => getContractByAddressAndAbi(addr, "IBasePool"));
  const [id, adapter] = await Promise.all([
    pool.getPoolId(),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const tokenBalances = await vault.getPoolTokens(id);
  const zIndex = tokenBalances.tokens.findIndex((t: string) => t.toLowerCase() === series.zero.toLowerCase());
  invariant(zIndex !== -1, "Could not find token that matches zero in pool");

  const tIndex = 1 - zIndex;
  const [target, zero, underlyingAddress] = await Promise.all([
    getContractByAddressAndAbi(series.target, "Token"),
    getContractByAddressAndAbi(series.zero, "Token"),
    adapter.underlying(),
  ]);
  const [underlyingContract, targetName, targetDecimals, zeroDecimals] = await Promise.all([
    getContractByAddressAndAbi(underlyingAddress, "Token"),
    target.name(),
    target.decimals(),
    zero.decimals(),
  ]);

  const [underlyingName, price] = await Promise.all([
    underlyingContract.name(),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
  ]);

  const targetBalance = ethersToBn(tokenBalances.balances[tIndex], targetDecimals);
  const zeroBalance = ethersToBn(tokenBalances.balances[zIndex], zeroDecimals);
  let tvl: BigNumber | undefined = undefined;
  if (price.ok) {
    const body = await price.json();
    // FIXME: not correct, because we still need to multiply zeroBalance
    // by the spot price.
    tvl = zeroBalance.plus(targetBalance).times(body.price);
  }
  return {
    id,
    address: pool.address,
    target: {
      name: targetName,
      address: target.address,
    },
    underlying: {
      name: underlyingName,
      address: underlyingAddress,
    },
    series,
    tvl,
  };
}

export async function getPools(series: SeriesInitialized[]): Promise<Pool[]> {
  return Promise.all(series.map(getPool));
}

export async function getSenseSupportedTargets(): Promise<Set<string>> {
  const series = await getSeries({ onlyActive: true });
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

export async function getTotalSupply(tokenAddress: string): Promise<BigNumber> {
  const contract = await getContractByAddressAndAbi(tokenAddress, "Token");
  const [decimals, totalSupply] = await Promise.all([contract.decimals(), contract.totalSupply()]);

  const bnTotalSupply = ethersToBn(totalSupply);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return bnTotalSupply.div(new BigNumber(10).pow(bnDec));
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

export async function getClaimPerTarget(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const [claimsIssuedPerTarget, targetPerZero] = await Promise.all([
    getClaimsIssuedPerTarget(series, opts),
    getTargetPerZero(series, opts),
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

export async function getTargetPerClaim(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const [targetPerCombine, targetPerZero] = await Promise.all([
    getTargetPerZeroAndClaimCombined(series, opts),
    getTargetPerZero(series, opts),
  ]);
  return targetPerCombine.minus(targetPerZero);
}

export async function getZeroPerTarget(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  return getZeroPrice(series, series.target, series.zero, opts);
}

export async function getTargetPerZero(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  return getZeroPrice(series, series.zero, series.target, opts);
}

export async function getZeroPrice(
  series: SeriesInitialized,
  tokenIn: string,
  tokenOut: string,
  opts: { blockTag?: number } = {}
) {
  const [spaceFactory, vault] = await Promise.all([getContract("SpaceFactory"), getContract("Vault")]);
  const spaceAddr = await spaceFactory.pools(series.adapter, series.maturity.unix());
  const space = await getContractByAddressAndAbi(spaceAddr, "Space");
  const poolId = await space.getPoolId();
  const { balances, tokens } = await vault.getPoolTokens(poolId, opts);
  const inIndex = tokens.findIndex((t: string) => t === tokenIn);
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
  const amountOut = await space.callStatic.onSwap(request, _reservesTokenIn, _reservesTokenOut, opts);

  return ethersToBn(amountOut).div(ethersToBn(amountIn));
}

// Returns the amount of claims issued per target, after fees
export async function getClaimsIssuedPerTarget(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const divider = await getContract("Divider");
  const targetIn = ethers.utils.parseEther("1");
  const claimsOut = await divider.callStatic.issue(series.adapter, series.maturity.unix(), targetIn, opts);
  return ethersToBn(claimsOut).div(ethersToBn(targetIn));
}

// Returns the amount of target after combining 1 claim and 1 zero, afer fees.
export async function getTargetPerZeroAndClaimCombined(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const adapter = await getContractByAddressAndAbi(series.adapter, "BaseAdapter");
  const scale = await adapter.callStatic.scale(opts);
  return new BigNumber(1).div(ethersToBn(scale, SENSE_FIXED_PRECISION));
}

// Function to get the initialized series from the `Divider` contract.
// @param onlyActive - whether or not to only fetch series that have not yet matured.
// @param target -  the name of the target token, or leave empty for all series
//
// @returns Promise<SeriesInitialized[]> - the initialized series
export async function getSeries({
  onlyActive,
  target,
}: {
  onlyActive: boolean;
  target?: string;
}): Promise<SeriesInitialized[]> {
  const divider = await getContract("Divider");
  const address = target ? await findAddress(target, getNetwork()) : null;
  const eventFilter = divider.filters.SeriesInitialized(null, null, null, null, null, address);
  const series = await divider.queryFilter(eventFilter);

  const now = dayjs();
  const decodedSeries = series
    .map((s) => s.decode?.(s.data, s.topics))
    .map((s) => ({ ...s, maturity: dayjs.unix(s.maturity.toNumber()) }));

  return onlyActive ? decodedSeries.filter((s) => !s.maturity.isBefore(now)) : decodedSeries;
}

export async function getSeriesMScale(series: SeriesInitialized): Promise<BigNumber> {
  const divider = await getContract("Divider");
  const seriesFromMapping = await divider.series(series.adapter, series.maturity.unix());
  return ethersToBn(seriesFromMapping.mscale);
}

function getAnnualDiscountRate(pv: number, fv: number, t: number): number {
  return (fv / pv) ** (1 / t) - 1;
}

export function getImpreciseImpliedRate(pv: BigNumber, fv: BigNumber, maturity: dayjs.Dayjs): BigNumber {
  return new BigNumber(
    getAnnualDiscountRate(pv.toNumber(), fv.toNumber(), (maturity.unix() - dayjs().unix()) / ONE_YEAR_SECONDS)
  ).times(100);
}

export async function getAccruedYield(claimAddress: string): Promise<BigNumber> {
  const claim = await getContractByAddressAndAbi(claimAddress, "Claim", true);
  const accruedYield = await claim.callStatic.collect();

  return ethersToBn(accruedYield, SENSE_FIXED_PRECISION);
}

async function calculatePurchasePriceZeros(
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
  // ethers seems to encode Swapped.sig incorrectly by right-aligning
  // the topic instead of left-aligning, which means that it fails to find any
  // events. Encoding it manually works, so this is a stop-gap solution
  // until a fix is implemented in ethers.
  const buys = await periphery.queryFilter(
    periphery.filters.Swapped(
      account.address,
      poolId,
      null,
      null,
      null,
      null,
      ethers.utils.defaultAbiCoder.encode(["bytes4"], [periphery.interface.getSighash("swapTargetForZeros")])
    )
  );
  const sells = await periphery.queryFilter(
    periphery.filters.Swapped(
      account.address,
      poolId,
      null,
      null,
      null,
      null,
      ethers.utils.defaultAbiCoder.encode(["bytes4"], [periphery.interface.getSighash("swapZerosForTarget")])
    )
  );

  const amountsIn = buys
    .map((s) => s.args && ethersToBn(s.args.amountIn, decimals))
    .filter((s) => !!s) as BigNumber[];
  const amountsOut = sells
    .map((s) => s.args && ethersToBn(s.args.amountOut.negated(), decimals))
    .filter((s) => !!s) as BigNumber[];

  const scales = await Promise.all(
    buys
      .concat(sells)
      .map((s) =>
        adapter.callStatic
          .scale({ blockTag: s.blockNumber })
          .then((s) => ethersToBn(s, SENSE_FIXED_PRECISION))
      )
  );

  return amountsIn
    .concat(amountsOut)
    .reduce((acc, amt, i) => acc.plus(amt.times(scales[i])), new BigNumber(0));
}

async function calculatePurchasePriceClaims(
  series: SeriesInitialized,
  account: Account,
  decimals: number
): Promise<BigNumber> {
  const [periphery, spaceFactory, vault, adapter] = await Promise.all([
    getContract("Periphery"),
    getContract("SpaceFactory"),
    getContract("Vault"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const spaceAddr = await spaceFactory.pools(series.adapter, series.maturity.unix());
  const space = await getContractByAddressAndAbi(spaceAddr, "Space");
  const poolId = await space.getPoolId();
  const buys = await periphery.queryFilter(
    periphery.filters.Swapped(
      account.address,
      poolId,
      null,
      null,
      null,
      null,
      ethers.utils.defaultAbiCoder.encode(["bytes4"], [periphery.interface.getSighash("swapTargetForClaims")])
    )
  );

  const sells = await periphery.queryFilter(
    periphery.filters.Swapped(
      account.address,
      poolId,
      null,
      null,
      null,
      null,
      ethers.utils.defaultAbiCoder.encode(["bytes4"], [periphery.interface.getSighash("swapClaimsForTarget")])
    )
  );
  const sellsDuringAddLiquidityFromTarget = await periphery.queryFilter(
    periphery.filters.Swapped(
      account.address,
      poolId,
      null,
      null,
      null,
      null,
      ethers.utils.defaultAbiCoder.encode(
        ["bytes4"],
        [periphery.interface.getSighash("addLiquidityFromTarget")]
      )
    )
  );
  const sellsDuringAddLiquidityFromUnderlying = await periphery.queryFilter(
    periphery.filters.Swapped(
      account.address,
      poolId,
      null,
      null,
      null,
      null,
      ethers.utils.defaultAbiCoder.encode(
        ["bytes4"],
        [periphery.interface.getSighash("addLiquidityFromUnderlying")]
      )
    )
  );

  const claimsPurchasedFromPeriphery = await Promise.all(
    buys.map(async (buy) => {
      if (!buy.args) return new BigNumber(0);
      const scale = await adapter.callStatic.scale({ blockTag: buy.blockNumber });
      const targetOutInUnderlying = ethersToBn(buy.args.amountOut, decimals).times(
        ethersToBn(scale, SENSE_FIXED_PRECISION)
      );
      return ethersToBn(buy.args.amountIn, decimals).minus(targetOutInUnderlying);
    })
  );

  const _positivePoolBalanceChanges = (
    await filterEventsBySender(
      vault.queryFilter(vault.filters.PoolBalanceChanged(poolId, periphery.address, null, null, null)),
      account.address
    )
  ).filter((e) => e.args && e.args.deltas[0].gt(0));

  const claimsPurchasedDuringAddLiquidity = await Promise.all(
    _positivePoolBalanceChanges.map(async (change) => {
      if (!change.args) return new BigNumber(0);
      const zeroIndex = change.args.tokens.findIndex((t) => t === series.zero);
      const claimsAmt = change.args.deltas[zeroIndex];
      const scale = await adapter.callStatic.scale({ blockTag: change.blockNumber });
      const targetPerClaim = await getTargetPerClaim(series, { blockTag: change.blockNumber });
      return ethersToBn(claimsAmt, decimals)
        .times(targetPerClaim)
        .times(ethersToBn(scale, SENSE_FIXED_PRECISION));
    })
  );

  const underlyingSpentToPurchaseClaims = sum(
    claimsPurchasedFromPeriphery.concat(claimsPurchasedDuringAddLiquidity)
  );

  const claimsSoldFromPeriphery = await Promise.all(
    sells.map(async (sell) => {
      if (!sell.args) return new BigNumber(0);
      const scale = await adapter.callStatic.scale({ blockTag: sell.blockNumber });
      const zerosOut = ethersToBn(sell.args.amountOut, decimals); // then joined to claims to produce zerosOut underlying
      const targetIn = ethersToBn(sell.args.amountIn, decimals); // also the amount of target repaid at the end
      return zerosOut.minus(targetIn.times(scale));
    })
  );

  const claimsSoldDuringAddLiquidity = await Promise.all(
    sellsDuringAddLiquidityFromTarget.concat(sellsDuringAddLiquidityFromUnderlying).map(async (sell) => {
      if (!sell.args) return new BigNumber(0);
      const scale = await adapter.callStatic.scale({ blockTag: sell.blockNumber });
      const targetOutInUnderlying = ethersToBn(sell.args.amountOut, decimals).times(scale);
      return ethersToBn(sell.args.amountIn, decimals).minus(targetOutInUnderlying);
    })
  );

  const underlyingGainedFromSellingClaims = sum(claimsSoldFromPeriphery.concat(claimsSoldDuringAddLiquidity));

  return underlyingSpentToPurchaseClaims.minus(underlyingGainedFromSellingClaims);
}

async function getZero(
  account: Account,
  series: SeriesInitialized,
  targetName: string
): Promise<Zero | undefined> {
  const [divider, zero, adapter] = await Promise.all([
    getContract("Divider"),
    getContractByAddressAndAbi(series.zero, "Token"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const [decimals, _balance, underlying, _scale, rateResponse] = await Promise.all([
    zero.decimals(),
    zero.balanceOf(account.address),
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
  const targetPerToken = await getTargetPerZero(series);
  const totalSellPriceInUnderlying = targetPerToken.times(balance).times(scale);

  const totalPricePurchasedInUnderlying = await calculatePurchasePriceZeros(series, account, decimals);
  const _redeemEvents = await divider.queryFilter(
    divider.filters.ZeroRedeemed(series.adapter, series.maturity.unix(), null)
  );
  const amountRedeemedUnderlying = sum(
    await Promise.all(
      _redeemEvents.map(async (evt) => {
        if (!evt.args) return new BigNumber(0);
        const scale = await adapter.callStatic.scale({ blockTag: evt.blockNumber });
        return ethersToBn(evt.args.redeemed, decimals).times(ethersToBn(scale, SENSE_FIXED_PRECISION));
      })
    )
  );
  const breakEvenPrice = totalPricePurchasedInUnderlying.div(balance);
  const breakEvenApy = getImpreciseImpliedRate(breakEvenPrice, new BigNumber(1), series.maturity);
  const profitAndLoss = totalSellPriceInUnderlying
    .minus(totalPricePurchasedInUnderlying)
    .div(totalPricePurchasedInUnderlying)
    .times(100);

  return {
    kind: "zero",
    position: totalSellPriceInUnderlying,
    futurePosition: balance,
    costBasis: totalPricePurchasedInUnderlying.minus(amountRedeemedUnderlying),
    profitAndLoss,
    breakEvenApy,
    apy,
    target: targetName,
    underlying: underlyingName,
    maturity: series.maturity,
    series,
    balance,
    address: zero.address,
  };
}

async function getClaim(
  account: Account,
  series: SeriesInitialized,
  targetName: string
): Promise<Claim | undefined> {
  const [claim, adapter, divider] = await Promise.all([
    getContractByAddressAndAbi(series.claim, "Token"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
    getContract("Divider"),
  ]);
  const [decimals, _balance, underlying, _scale, rateResponse] = await Promise.all([
    claim.decimals(),
    claim.balanceOf(account.address),
    adapter.underlying(),
    adapter.callStatic.scale(),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
  ]);

  if (_balance.lte(0)) return undefined;
  const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
  const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
  const [underlyingName, rate, targetPerClaim, totalPricePurchasedInUnderlying, collectEvents] =
    await Promise.all([
      underlyingContract.name(),
      rateResponse.json(),
      getTargetPerClaim(series),
      calculatePurchasePriceClaims(series, account, decimals),
      filterEventsBySender(
        divider.queryFilter(divider.filters.Collected(series.adapter, series.maturity.unix(), null)),
        account.address
      ),
    ]);
  const balance = ethersToBn(_balance, decimals);
  const apy = rate.earn;
  let accruedYield: BigNumber | undefined;
  try {
    accruedYield = await getAccruedYield(series.claim);
  } catch (e) {
    // do nothing. this happens when a series is matured but not settled past
    // the settlement window.
  }

  const pastYieldCollected = await Promise.all(
    collectEvents.map(async (e) => {
      if (!e.args) return new BigNumber(0);
      const collected = ethersToBn(e.args?.collected, decimals);
      const scale = await adapter.callStatic.scale({ blockTag: e.blockNumber });
      return collected.times(ethersToBn(scale, SENSE_FIXED_PRECISION));
    })
  );
  const totalPastYieldCollected = sum(pastYieldCollected);
  const costBasis = totalPricePurchasedInUnderlying.minus(totalPastYieldCollected);

  const totalSellPriceInUnderlying = targetPerClaim.times(balance).times(scale);
  const position = targetPerClaim
    .times(balance)
    .plus(accruedYield ?? new BigNumber(0))
    .times(scale);
  const _t = series.maturity.diff(dayjs(), "s") / ONE_YEAR_SECONDS;
  const _y = (1 + apy / 100) ** _t;
  const futurePosition = position.times(_y);
  const breakEvenPrice = new BigNumber(1).minus(totalPricePurchasedInUnderlying.div(balance));
  const breakEvenApy = getImpreciseImpliedRate(breakEvenPrice, new BigNumber(1), series.maturity);
  const profitAndLoss = totalSellPriceInUnderlying
    .minus(totalPricePurchasedInUnderlying)
    .div(totalPricePurchasedInUnderlying)
    .times(100);

  return {
    kind: "claim",
    position,
    futurePosition,
    costBasis,
    profitAndLoss,
    breakEvenApy,
    accruedPastYield: totalPastYieldCollected,
    target: targetName,
    underlying: underlyingName,
    maturity: series.maturity,
    series,
    apy,
    accruedYieldInTarget: accruedYield,
    accruedYieldInUnderlying: accruedYield && accruedYield.times(scale),
    balance,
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
  if (claim) {
    positions.push(claim);
  }
  if (zero) {
    positions.push(zero);
  }

  return positions;
}

export async function getPoolPosition(
  account: Account,
  series: SeriesInitialized
): Promise<LPShare | undefined> {
  const [spaceFactory, periphery, vault, target, adapter] = await Promise.all([
    getContract("SpaceFactory"),
    getContract("Periphery"),
    getContract("Vault"),
    getContractByAddressAndAbi(series.target, "Token"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const [tDecimals, issuanceFee, pool, tName, uAddr, currScale] = await Promise.all([
    target.decimals(),
    adapter.getIssuanceFee().then((f) => ethersToBn(f, SENSE_FIXED_PRECISION)),
    spaceFactory
      .pools(series.adapter, series.maturity.unix())
      .then((addr: string) => getContractByAddressAndAbi(addr, "IBasePool")),
    target.name(),
    adapter.underlying(),
    adapter.callStatic.scale().then((s) => ethersToBn(s, SENSE_FIXED_PRECISION)),
  ]);
  const [lpBalance, lpDecimals] = await getBalance(pool.address, account.address);
  if (lpBalance.lte(0)) return undefined;

  const lpTotalSupply = await getTotalSupply(pool.address);
  const uName = await getContractByAddressAndAbi(uAddr, "Token").then((t) => t.name());
  const poolId = await pool.getPoolId();
  const poolBalanceChanges = await filterEventsBySender(
    vault.queryFilter(vault.filters.PoolBalanceChanged(poolId, periphery.address, null, null, null)),
    account.address
  );
  const scales = await Promise.all(
    poolBalanceChanges.map((c) =>
      adapter.callStatic.scale({ blockTag: c.blockNumber }).then((s) => ethersToBn(s, SENSE_FIXED_PRECISION))
    )
  );

  const totalPricePurchasedInUnderlying = poolBalanceChanges.reduce((acc, c, i) => {
    if (!c.args) return acc;
    const targetIndex = c.args.tokens.findIndex((t) => t === series.target);
    const targetDelta = ethersToBn(c.args.deltas[targetIndex], tDecimals);
    const zeroDelta = ethersToBn(c.args.deltas[1 - targetIndex], tDecimals);
    // We can calculate the number of target t used to issue zeros z, as follows:
    // z = (t - (fee * t)) * scale
    // z / scale = (1 - fee) * t
    // t = z / scale * (1 / (1 - fee))
    const zerosToTarget = zeroDelta
      .div(scales[i])
      .times(new BigNumber(1).div(new BigNumber(1).minus(issuanceFee)));
    return acc.plus(targetDelta.plus(zerosToTarget).times(scales[i]));
  }, new BigNumber(0));

  let totalSellPriceInUnderlying: BigNumber | undefined;
  try {
    const sellPrice = await periphery.callStatic.removeLiquidityToUnderlying(
      series.adapter,
      series.maturity.unix(),
      bnToEthers(lpBalance, lpDecimals),
      [0, 0],
      0
    );
    totalSellPriceInUnderlying = ethersToBn(sellPrice, lpDecimals.toNumber());
  } catch (e) {
    // do nothing - this is expected if they don't have approval
  }

  const share = lpBalance.div(lpTotalSupply);
  const tokens = await vault.getPoolTokens(poolId);
  const zIndex = tokens.tokens.findIndex((t) => t === series.zero);
  const zeroReserve = ethersToBn(tokens.balances[zIndex], tDecimals);
  const targetReserve = ethersToBn(tokens.balances[1 - zIndex], tDecimals);
  const zeroSpotPrice = await getTargetPerZero(series);
  const position = targetReserve
    .plus(zeroReserve.times(zeroSpotPrice))
    .div(lpTotalSupply)
    .times(lpBalance)
    .times(currScale);
  const costBasis = totalPricePurchasedInUnderlying;
  const profitAndLoss =
    totalSellPriceInUnderlying &&
    totalSellPriceInUnderlying
      .minus(totalPricePurchasedInUnderlying)
      .div(totalPricePurchasedInUnderlying)
      .times(100);

  return {
    kind: "lpshare",
    share,
    maturity: series.maturity,
    series: series,
    address: pool.address,
    underlying: uName,
    target: tName,
    costBasis,
    profitAndLoss,
    position,
    balance: lpBalance,
  };
}

export async function getPoolPositions(account: Account, series: SeriesInitialized[]): Promise<LPShare[]> {
  const positions = await Promise.all(series.map((s) => getPoolPosition(account, s)));
  return positions.filter((p) => !!p) as LPShare[];
}

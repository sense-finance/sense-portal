import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { getBalance, getTotalSupply } from "@/lib/api/chain/token";
import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { filterEventsBySender } from "@/lib/api/utils";
import { SeriesInitialized, Position, Account, Claim, Zero, LPShare } from "@/types/models";
import { ONE_YEAR_SECONDS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn, bnToEthers, sum } from "@/lib/bignumber";
import { getPool } from "@/lib/api/chain/pool";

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
  return getZeroPrice(series.adapter, series.maturity.unix(), series.target, series.zero, opts);
}

export async function getTargetPerZero(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  return getZeroPrice(series.adapter, series.maturity.unix(), series.zero, series.target, opts);
}

export async function getZeroPriceForPool(
  poolId: string,
  poolAddr: string,
  tokenIn: string,
  tokenOut: string,
  poolInBalance: ethers.BigNumber,
  poolOutBalance: ethers.BigNumber
): Promise<BigNumber> {
  const space = await getContractByAddressAndAbi(poolAddr, "Space");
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

  const amountOut = await space.callStatic.onSwap(request, poolInBalance, poolOutBalance);

  return ethersToBn(amountOut).div(ethersToBn(amountIn));
}

export async function getZeroPrice(
  adapter: string,
  maturity: number,
  tokenIn: string,
  tokenOut: string,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const [spaceFactory, vault] = await Promise.all([getContract("SpaceFactory"), getContract("Vault")]);
  const spaceAddr = await spaceFactory.pools(adapter, maturity);
  const space = await getContractByAddressAndAbi(spaceAddr, "Space");
  const poolId = await space.getPoolId();
  const { balances, tokens } = await vault.getPoolTokens(poolId, opts);
  const inIndex = tokens.findIndex((t: string) => t.toLowerCase() === tokenIn.toLowerCase());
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
  const [adapter, target] = await Promise.all([
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
    getContractByAddressAndAbi(series.target, "Token"),
  ]);
  const [_scale, _fee, decimals] = await Promise.all([
    adapter.callStatic.scale(opts),
    adapter.ifee(),
    target.decimals(),
  ]);
  const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
  const fee = ethersToBn(_fee, decimals);

  const targetIn = new BigNumber(1);
  const underlyingIn = targetIn.times(scale);
  const claimsOut = underlyingIn.minus(underlyingIn.times(fee));
  return claimsOut;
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
  const [buys, sells] = await Promise.all([
    periphery.queryFilter(
      periphery.filters.Swapped(
        account.address,
        poolId,
        null,
        null,
        null,
        null,
        ethers.utils.defaultAbiCoder.encode(
          ["bytes4"],
          [periphery.interface.getSighash("swapTargetForZeros")]
        )
      )
    ),
    periphery.queryFilter(
      periphery.filters.Swapped(
        account.address,
        poolId,
        null,
        null,
        null,
        null,
        ethers.utils.defaultAbiCoder.encode(
          ["bytes4"],
          [periphery.interface.getSighash("swapZerosForTarget")]
        )
      )
    ),
  ]);

  const amountsIn = buys
    .map((s) => s.args && ethersToBn(s.args.amountIn, decimals))
    .filter((s) => !!s) as BigNumber[];
  const amountsOut = sells
    .map((s) => s.args && ethersToBn(s.args.amountOut, decimals).negated())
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
  const _buys = periphery.queryFilter(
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

  const _sells = periphery.queryFilter(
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
  const _sellsDuringAddLiquidityFromTarget = periphery.queryFilter(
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
  const _sellsDuringAddLiquidityFromUnderlying = periphery.queryFilter(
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

  const _positivePoolBalanceChanges = filterEventsBySender(
    vault.queryFilter(vault.filters.PoolBalanceChanged(poolId, periphery.address, null, null, null)),
    account.address
  ).then((evts) => evts.filter((e) => e.args && e.args.deltas[0].gt(0)));

  const [
    buys,
    sells,
    sellsDuringAddLiquidityFromTarget,
    sellsDuringAddLiquidityFromUnderlying,
    positivePoolBalanceChanges,
  ] = await Promise.all([
    _buys,
    _sells,
    _sellsDuringAddLiquidityFromTarget,
    _sellsDuringAddLiquidityFromUnderlying,
    _positivePoolBalanceChanges,
  ]);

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

  const _claimsPurchasedDuringAddLiquidity = Promise.all(
    positivePoolBalanceChanges.map(async (change) => {
      if (!change.args) return new BigNumber(0);
      const zeroIndex = change.args.tokens.findIndex((t: string) => t === series.zero);
      const claimsAmt = change.args.deltas[zeroIndex];
      const [scale, targetPerClaim] = await Promise.all([
        adapter.callStatic.scale({ blockTag: change.blockNumber }),
        getTargetPerClaim(series, { blockTag: change.blockNumber }),
      ]);
      return ethersToBn(claimsAmt, decimals)
        .times(targetPerClaim)
        .times(ethersToBn(scale, SENSE_FIXED_PRECISION));
    })
  );

  const _claimsSoldFromPeriphery = Promise.all(
    sells.map(async (sell) => {
      if (!sell.args) return new BigNumber(0);
      const scale = await adapter.callStatic.scale({ blockTag: sell.blockNumber });
      const zerosOut = ethersToBn(sell.args.amountOut, decimals); // then joined to claims to produce zerosOut underlying
      const targetIn = ethersToBn(sell.args.amountIn, decimals); // also the amount of target repaid at the end
      return zerosOut.minus(targetIn.times(scale));
    })
  );

  const _claimsSoldDuringAddLiquidity = Promise.all(
    sellsDuringAddLiquidityFromTarget.concat(sellsDuringAddLiquidityFromUnderlying).map(async (sell) => {
      if (!sell.args) return new BigNumber(0);
      const scale = await adapter.callStatic.scale({ blockTag: sell.blockNumber });
      const targetOutInUnderlying = ethersToBn(sell.args.amountOut, decimals).times(scale);
      return ethersToBn(sell.args.amountIn, decimals).minus(targetOutInUnderlying);
    })
  );

  const [claimsPurchasedDuringAddLiquidity, claimsSoldFromPeriphery, claimsSoldDuringAddLiquidity] =
    await Promise.all([
      _claimsPurchasedDuringAddLiquidity,
      _claimsSoldFromPeriphery,
      _claimsSoldDuringAddLiquidity,
    ]);

  const underlyingGainedFromSellingClaims = sum(claimsSoldFromPeriphery.concat(claimsSoldDuringAddLiquidity));

  const underlyingSpentToPurchaseClaims = sum(
    claimsPurchasedFromPeriphery.concat(claimsPurchasedDuringAddLiquidity)
  );

  return underlyingSpentToPurchaseClaims.minus(underlyingGainedFromSellingClaims);
}

async function getZero(
  account: Account,
  series: SeriesInitialized,
  targetName: string
): Promise<Zero | undefined> {
  const [balance, decimals] = await getBalance(series.zero, account.address);
  if (balance.lte(0)) return undefined;
  const [divider, zero, adapter] = await Promise.all([
    getContract("Divider"),
    getContractByAddressAndAbi(series.zero, "Token"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const [underlying, _scale, rateResponse, _redeemEvents] = await Promise.all([
    adapter.underlying(),
    adapter.callStatic.scale(),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
    divider.queryFilter(divider.filters.ZeroRedeemed(series.adapter, series.maturity.unix(), null)),
  ]);
  const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
  const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
  const [underlyingName, rate, targetPerToken, totalPricePurchasedInUnderlying, _amountRedeemedUnderlying] =
    await Promise.all([
      underlyingContract.name(),
      rateResponse.json(),
      getTargetPerZero(series),
      calculatePurchasePriceZeros(series, account, decimals.toNumber()),
      Promise.all(
        _redeemEvents.map(async (evt) => {
          if (!evt.args) return new BigNumber(0);
          const scale = await adapter.callStatic.scale({ blockTag: evt.blockNumber });
          return ethersToBn(evt.args.redeemed, decimals.toNumber()).times(
            ethersToBn(scale, SENSE_FIXED_PRECISION)
          );
        })
      ),
    ]);
  const amountRedeemedUnderlying = sum(_amountRedeemedUnderlying);
  const apy = rate.earn;
  const totalSellPriceInUnderlying = targetPerToken.times(balance).times(scale);
  const costBasis = totalPricePurchasedInUnderlying.minus(amountRedeemedUnderlying);
  // const breakEvenPrice = costBasis.div(balance);
  // const breakEvenApy = getImpreciseImpliedRate(breakEvenPrice, new BigNumber(1), series.maturity);
  const profitAndLoss = totalSellPriceInUnderlying
    .minus(totalPricePurchasedInUnderlying)
    .div(totalPricePurchasedInUnderlying)
    .times(100);

  return {
    kind: "zero",
    position: totalSellPriceInUnderlying,
    futurePosition: balance,
    costBasis,
    profitAndLoss,
    // This may be used again in the future.
    // breakEvenApy,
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
  const [balance, decimals] = await getBalance(series.claim, account.address);
  if (balance.lte(0)) return undefined;

  const [adapter, divider] = await Promise.all([
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
    getContract("Divider"),
  ]);
  const [underlying, _scale, rateResponse, collectEvents] = await Promise.all([
    adapter.underlying(),
    adapter.callStatic.scale(),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
    filterEventsBySender(
      divider.queryFilter(divider.filters.Collected(series.adapter, series.maturity.unix(), null)),
      account.address
    ),
  ]);
  const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
  const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
  const [
    underlyingName,
    rate,
    targetPerClaim,
    totalPricePurchasedInUnderlying,
    accruedYield,
    pastYieldCollected,
  ] = await Promise.all([
    underlyingContract.name(),
    rateResponse.json(),
    getTargetPerClaim(series),
    calculatePurchasePriceClaims(series, account, decimals.toNumber()),
    getAccruedYield(series.claim).catch(() => undefined),
    Promise.all(
      collectEvents.map(async (e) => {
        if (!e.args) return new BigNumber(0);
        const collected = ethersToBn(e.args?.collected, decimals.toNumber());
        const scale = await adapter.callStatic.scale({ blockTag: e.blockNumber });
        return collected.times(ethersToBn(scale, SENSE_FIXED_PRECISION));
      })
    ),
  ]);
  const apy = rate.earn;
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
  // const breakEvenPrice = new BigNumber(1).minus(totalPricePurchasedInUnderlying.div(balance));
  // const breakEvenApy = getImpreciseImpliedRate(breakEvenPrice, new BigNumber(1), series.maturity);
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
    // This may be used again in the future.
    // breakEvenApy,
    accruedPastYield: totalPastYieldCollected,
    target: targetName,
    underlying: underlyingName,
    maturity: series.maturity,
    series,
    apy,
    accruedYieldInTarget: accruedYield,
    accruedYieldInUnderlying: accruedYield && accruedYield.times(scale),
    balance,
    address: series.claim,
  };
}

export async function getAllPositions(account: Account): Promise<Position[]> {
  const positionQuery = `query($owner: String) {
  claimPositions(where: {owner: $owner}) {
    series {
      target
      zero
      claim
      targetName
      underlyingName
      adapter
      maturity
      pool {
        poolId
        address
        zeroBalance
        targetBalance
      }
    }
    collected
    sellPriceInUnderlying
    sellDuringAddLiquidityInUnderlying
    purchasePriceInUnderlying
    purchaseDuringAddLiquidityInUnderlying
  }
  zeroPositions(where: {owner: $owner}) {
    series {
      target
      zero
      targetName
      underlyingName
      adapter
      maturity
      pool {
        poolId
        address
        zeroBalance
        targetBalance
      }
    }
    redeemed
    sellPriceInUnderlying
    purchasePriceInUnderlying
  }
  lpsharePositions(where: {owner: $owner}) {
    series {
      target
      zero
      targetName
      underlyingName
      adapter
      maturity
      pool {
        poolId
        address
        zeroBalance
        targetBalance
      }
    }
    sellPriceInUnderlying
    purchasePriceInUnderlying
  }
}`;
  const positions = await fetch(
    "https://api.thegraph.com/subgraphs/id/QmZdGYE5c85yEXmShtxXVN46ASfdLqxzEVJGuN1iwvRD5Q",
    {
      method: "post",
      body: JSON.stringify({ query: positionQuery, variables: { owner: account.address } }),
    }
  ).then((res) => res.json());

  const lpShares = Promise.all(
    (positions.data.lpsharePositions as any).map((lp) => enhanceLpShare(account, lp))
  );
  const zeros = Promise.all(
    (positions.data.zeroPositions as any).map((z) => enhanceZeroPosition(account, z))
  );
  const claims = Promise.all(
    (positions.data.claimPositions as any).map((z) => enhanceClaimPosition(account, z))
  );
  const allPositions = await Promise.all([zeros, claims, lpShares]).then((a) => a.flat());
  return allPositions.filter((lp) => !!lp) as Position[];
}

async function enhanceClaimPosition(account: Account, c: any): Promise<Claim | undefined> {
  const series = c.series;
  const [vault, adapter, [balance, decimals]] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
    getBalance(series.claim, account.address),
  ]);
  if (balance.lte(0)) return undefined;

  const [_scale, rateResponse, poolTokens] = await Promise.all([
    adapter.callStatic.scale(),
    fetch(`/api/v0.1/rates/${series.targetName}/latest`),
    vault.getPoolTokens(series.pool.poolId),
  ]);
  const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
  const targetIndex = poolTokens.tokens.findIndex((t) => t.toLowerCase() === series.target.toLowerCase());

  const [rate, targetPerZero, accruedYield] = await Promise.all([
    rateResponse.json(),
    getZeroPriceForPool(
      series.pool.poolId,
      series.pool.address,
      series.zero,
      series.target,
      poolTokens.balances[1 - targetIndex],
      poolTokens.balances[targetIndex]
    ),
    getAccruedYield(series.claim).catch(() => undefined),
  ]);
  const targetPerClaim = new BigNumber(1).div(scale).minus(targetPerZero);
  const apy = rate.earn;
  const totalPastYieldCollected = new BigNumber(c.collected);
  const totalPricePurchasedInUnderlying = new BigNumber(c.purchasePriceInUnderlying)
    .plus(new BigNumber(c.purchaseDuringAddLiquidityInUnderlying))
    .minus(new BigNumber(c.sellPriceInUnderlying))
    .minus(new BigNumber(c.sellDuringAddLiquidityInUnderlying));
  const costBasis = totalPricePurchasedInUnderlying.minus(totalPastYieldCollected);
  const totalSellPriceInUnderlying = targetPerClaim.times(balance).times(scale);
  const position = targetPerClaim
    .times(balance)
    .plus(accruedYield ?? new BigNumber(0))
    .times(scale);
  const _t = dayjs.unix(series.maturity).diff(dayjs(), "s") / ONE_YEAR_SECONDS;
  const _y = (1 + apy / 100) ** _t;
  const futurePosition = position.times(_y);
  // const breakEvenPrice = new BigNumber(1).minus(totalPricePurchasedInUnderlying.div(balance));
  // const breakEvenApy = getImpreciseImpliedRate(breakEvenPrice, new BigNumber(1), series.maturity);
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
    // This may be used again in the future.
    // breakEvenApy,
    accruedPastYield: totalPastYieldCollected,
    target: series.targetName,
    underlying: series.underlyingName,
    maturity: dayjs.unix(series.maturity),
    series: { ...series, maturity: dayjs.unix(series.maturity) },
    apy,
    accruedYieldInTarget: accruedYield,
    accruedYieldInUnderlying: accruedYield && accruedYield.times(scale),
    balance,
    address: series.claim,
  };
}

async function enhanceZeroPosition(account: Account, z: any): Promise<Zero | undefined> {
  const series = z.series;
  const [vault, zero, adapter, [balance, decimals]] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(series.zero, "Token"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
    getBalance(series.zero, account.address),
  ]);
  if (balance.lte(0)) return undefined;
  const [_scale, rateResponse, poolTokens] = await Promise.all([
    adapter.callStatic.scale(),
    fetch(`/api/v0.1/rates/${series.targetName}/latest`),
    vault.getPoolTokens(series.pool.poolId),
  ]);
  const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
  const targetIndex = poolTokens.tokens.findIndex((t) => t.toLowerCase() === series.target.toLowerCase());

  const [rate, targetPerToken] = await Promise.all([
    rateResponse.json(),
    getZeroPriceForPool(
      series.pool.poolId,
      series.pool.address,
      series.zero,
      series.target,
      poolTokens.balances[1 - targetIndex],
      poolTokens.balances[targetIndex]
    ),
  ]);
  const amountRedeemedUnderlying = new BigNumber(z.redeemed);
  const totalPricePurchasedInUnderlying = new BigNumber(z.purchasePriceInUnderlying).minus(
    new BigNumber(z.sellPriceInUnderlying)
  );
  const apy = rate.earn;
  const totalSellPriceInUnderlying = targetPerToken.times(balance).times(scale);
  const costBasis = totalPricePurchasedInUnderlying.minus(amountRedeemedUnderlying);
  // const breakEvenPrice = costBasis.div(balance);
  // const breakEvenApy = getImpreciseImpliedRate(breakEvenPrice, new BigNumber(1), series.maturity);
  const profitAndLoss = totalSellPriceInUnderlying
    .minus(totalPricePurchasedInUnderlying)
    .div(totalPricePurchasedInUnderlying)
    .times(100);

  return {
    kind: "zero",
    position: totalSellPriceInUnderlying,
    futurePosition: balance,
    costBasis,
    profitAndLoss,
    // This may be used again in the future.
    // breakEvenApy,
    apy,
    target: series.targetName,
    underlying: series.underlyingName,
    maturity: dayjs.unix(series.maturity),
    series: { ...series, maturity: dayjs.unix(series.maturity) },
    balance,
    address: zero.address,
  };
}

async function enhanceLpShare(account: Account, lpShare: any): Promise<LPShare | undefined> {
  const series = lpShare.series;
  const poolAddr = series.pool.address;
  const vault = await getContract("Vault");
  const [periphery, adapter, [lpBalance, lpDecimals], poolTokens] = await Promise.all([
    getContract("Periphery"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
    getBalance(poolAddr, account.address),
    vault.getPoolTokens(lpShare.series.pool.poolId),
  ]);
  if (lpBalance.lte(0)) return undefined;
  const targetIndex = poolTokens.tokens.findIndex((t) => t.toLowerCase() === series.target.toLowerCase());
  const poolTargetBalance = ethersToBn(poolTokens.balances[targetIndex], lpDecimals.toNumber());
  const poolZeroBalance = ethersToBn(poolTokens.balances[1 - targetIndex], lpDecimals.toNumber());
  const [lpTotalSupply, totalSellPriceInUnderlying, zeroSpotPrice, currScale] = await Promise.all([
    getTotalSupply(poolAddr),
    periphery.callStatic
      .removeLiquidityToUnderlying(
        series.adapter,
        series.maturity,
        bnToEthers(lpBalance, lpDecimals),
        [0, 0],
        0
      )
      .then((sellPrice) => ethersToBn(sellPrice, lpDecimals.toNumber()))
      .catch(() => undefined), // occurs when we don't have approval
    getZeroPriceForPool(
      series.pool.poolId,
      poolAddr,
      series.zero,
      series.target,
      poolTokens.balances[1 - targetIndex],
      poolTokens.balances[targetIndex]
    ),
    adapter.callStatic.scale().then((s) => ethersToBn(s, SENSE_FIXED_PRECISION)),
  ]);
  const totalPricePurchasedInUnderlying = new BigNumber(lpShare.purchasePriceInUnderlying).minus(
    new BigNumber(lpShare.sellPriceInUnderlying)
  );
  const share = lpBalance.div(lpTotalSupply);
  const position = poolTargetBalance
    .plus(poolZeroBalance.times(zeroSpotPrice))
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
    maturity: dayjs.unix(series.maturity),
    series: series,
    address: poolAddr,
    underlying: lpShare.series.underlyingName,
    target: lpShare.series.targetName,
    costBasis,
    profitAndLoss,
    position,
    balance: lpBalance,
    pool: {
      id: series.pool.poolId,
      address: poolAddr,
      target: {
        name: lpShare.series.targetName,
        address: lpShare.series.target,
        balance: poolTargetBalance,
      },
      zero: {
        address: lpShare.series.zero,
        balance: poolZeroBalance,
      },
      underlying: {
        name: lpShare.series.underlyingName,
        address: lpShare.series.underlying,
      },
      series,
    },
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

  const positions = await Promise.all([
    getClaim(account, series, targetName),
    getZero(account, series, targetName),
    getPoolPosition(account, series),
  ]);

  return positions.filter((p) => !!p) as Position[];
}

export async function getPoolPosition(
  account: Account,
  series: SeriesInitialized
): Promise<LPShare | undefined> {
  const [lpBalance, lpDecimals] = await getContract("PoolManager").then((pm) =>
    pm
      .sPools(series.adapter, series.maturity.unix())
      .then((poolAddr: string) => getBalance(poolAddr, account.address))
  );
  if (lpBalance.lte(0)) return undefined;

  const [periphery, vault, target, adapter, pool, zeroSpotPrice] = await Promise.all([
    getContract("Periphery"),
    getContract("Vault"),
    getContractByAddressAndAbi(series.target, "Token"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
    getPool(series),
    getTargetPerZero(series),
  ]);

  const [lpTotalSupply, totalSellPriceInUnderlying, tDecimals, issuanceFee, currScale] = await Promise.all([
    getTotalSupply(pool.address),
    periphery.callStatic
      .removeLiquidityToUnderlying(
        series.adapter,
        series.maturity.unix(),
        bnToEthers(lpBalance, lpDecimals),
        [0, 0],
        0
      )
      .then((sellPrice) => ethersToBn(sellPrice, lpDecimals.toNumber()))
      .catch(() => undefined), // occurs when we don't have approval
    target.decimals(),
    adapter.ifee().then((f: ethers.BigNumber) => ethersToBn(f, SENSE_FIXED_PRECISION)),
    adapter.callStatic.scale().then((s) => ethersToBn(s, SENSE_FIXED_PRECISION)),
  ]);

  const targetsPurchasedInUnderlying = await filterEventsBySender(
    vault.queryFilter(vault.filters.PoolBalanceChanged(pool.id, periphery.address, null, null, null)),
    account.address
  ).then((changes) =>
    Promise.all(
      changes.map(async (c) => {
        if (!c.args) return new BigNumber(0);

        const scale = await adapter.callStatic
          .scale({ blockTag: c.blockNumber })
          .then((s) => ethersToBn(s, SENSE_FIXED_PRECISION));
        const targetIndex = c.args.tokens.findIndex((t: string) => t === series.target);
        const targetDelta = ethersToBn(c.args.deltas[targetIndex], tDecimals);
        const zeroDelta = ethersToBn(c.args.deltas[1 - targetIndex], tDecimals);
        // We can calculate the number of target t used to issue zeros z, as follows:
        // z = (t - (fee * t)) * scale
        // z / scale = (1 - fee) * t
        // t = z / scale * (1 / (1 - fee))
        const zerosToTarget = zeroDelta
          .div(scale)
          .times(new BigNumber(1).div(new BigNumber(1).minus(issuanceFee)));

        return targetDelta.plus(zerosToTarget).times(scale);
      })
    )
  );

  const totalPricePurchasedInUnderlying = sum(targetsPurchasedInUnderlying);
  const share = lpBalance.div(lpTotalSupply).times(100);
  const position = pool.target.balance
    .plus(pool.zero.balance.times(zeroSpotPrice))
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
    underlying: pool.underlying.name,
    target: pool.target.name,
    costBasis,
    profitAndLoss,
    position,
    balance: lpBalance,
    pool,
  };
}

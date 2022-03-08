import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, getContractBuilder } from "@/lib/contracts";
import { SeriesWithPool, SeriesInitialized, Position, Account, Claim, Zero, LPShare } from "@/types/models";
import { ONE_YEAR_SECONDS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { Position as GraphPosition, ZeroPosition, ClaimPosition, LpSharePosition } from "@/lib/api/graph";
import { graphApi, backendApi } from "@/lib/api";
import { getBalance } from "@/lib/api/chain/token";
import { getBlockFinder } from "@/lib/chain/utils";

import { calculatePoolApy } from "./pool";

export function calculateYieldUntilMaturity(apy: number, maturity: dayjs.Dayjs): number {
  const _t = maturity.diff(dayjs(), "s") / ONE_YEAR_SECONDS;
  return (1 + apy / 100) ** _t;
}

// Returns the amount of claims issued per target, after fees
export async function getClaimsIssuedPerTarget(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const adapter = await getContractByAddressAndAbi(series.adapter, "BaseAdapter");
  const _scale = await adapter.callStatic.scale(opts);
  const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
  const underlyingIn = new BigNumber(1).times(scale);
  const claimsOut = underlyingIn.minus(underlyingIn.times(series.issuanceFee));
  return claimsOut;
}

// Returns the amount of target after combining 1 claim and 1 zero, afer fees.
async function getTargetPerZeroAndClaimCombined(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const adapter = await getContractByAddressAndAbi(series.adapter, "BaseAdapter");
  const scale = await adapter.callStatic.scale(opts);
  return new BigNumber(1).div(ethersToBn(scale, SENSE_FIXED_PRECISION));
}

export async function getClaimPerTarget(
  series: SeriesWithPool,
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
  series: SeriesWithPool,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const [targetPerCombine, targetPerZero] = await Promise.all([
    getTargetPerZeroAndClaimCombined(series, opts),
    getTargetPerZero(series, opts),
  ]);
  return targetPerCombine.minus(targetPerZero);
}

export async function getZeroPerTarget(
  series: SeriesWithPool,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const [vault, space] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(series.pool.address, "Space"),
  ]);
  const { balances, tokens } = await vault.getPoolTokens(series.pool.poolId, opts);
  const inIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
  return getZeroPrice(
    space,
    series.pool.poolId,
    series.target,
    series.zero,
    balances[inIndex],
    balances[1 - inIndex],
    opts
  );
}

export async function getTargetPerZero(
  series: SeriesWithPool,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const [vault, space] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(series.pool.address, "Space"),
  ]);
  const { balances, tokens } = await vault.getPoolTokens(series.pool.poolId, opts);
  const inIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.zero.toLowerCase());
  return getZeroPrice(
    space,
    series.pool.poolId,
    series.zero,
    series.target,
    balances[inIndex],
    balances[1 - inIndex],
    opts
  );
}

export async function getZeroPrice(
  space: ethers.Contract,
  poolId: string,
  tokenIn: string,
  tokenOut: string,
  poolInBalance: ethers.BigNumber,
  poolOutBalance: ethers.BigNumber,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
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
  const amountOut = await space.callStatic.onSwap(request, poolInBalance, poolOutBalance, opts);

  return ethersToBn(amountOut).div(ethersToBn(amountIn));
}

function getAnnualDiscountRate(pv: number, fv: number, t: number): number {
  return (fv / pv) ** (1 / t) - 1;
}

export function getImpreciseImpliedRate(pv: BigNumber, fv: BigNumber, maturity: dayjs.Dayjs): BigNumber {
  return new BigNumber(
    getAnnualDiscountRate(pv.toNumber(), fv.toNumber(), (maturity.unix() - dayjs().unix()) / ONE_YEAR_SECONDS)
  ).times(100);
}

interface SeriesWithData extends SeriesWithPool {
  scale: BigNumber;
  pool: {
    ts: BigNumber;
    targetBalance: BigNumber;
    zeroBalance: BigNumber;
    pastTargetBalance?: BigNumber;
    pastZeroBalance?: BigNumber;
    targetPerZero: BigNumber;
    totalSupply: BigNumber;
  } & SeriesWithPool["pool"];
}

export async function calculatePurchasePriceZeros(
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
  const [buys, buysUnderlying, sells, sellsUnderlying] = await Promise.all([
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
          [periphery.interface.getSighash("swapUnderlyingForZeros")]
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
          [periphery.interface.getSighash("swapZerosForUnderlying")]
        )
      )
    ),
  ]);

  const amountsTargetIn = buys
    .map((s) => s.args && ethersToBn(s.args.amountIn, decimals))
    .filter((s) => !!s) as BigNumber[];
  const amountsTargetOut = sells
    .map((s) => s.args && ethersToBn(s.args.amountOut, decimals).negated())
    .filter((s) => !!s) as BigNumber[];
  const amountsUnderlyingIn = buysUnderlying
    .map((s) => s.args && ethersToBn(s.args.amountIn, decimals))
    .filter((s) => !!s) as BigNumber[];
  const amountsUnderlyingOut = sellsUnderlying
    .map((s) => s.args && ethersToBn(s.args.amountOut, decimals).negated())
    .filter((s) => !!s) as BigNumber[];

  const scales = await Promise.all(
    buys
      .concat(sells)
      .concat(buysUnderlying)
      .concat(sellsUnderlying)
      .map((s) =>
        adapter.callStatic
          .scale({ blockTag: s.blockNumber })
          .then((s) => ethersToBn(s, SENSE_FIXED_PRECISION))
      )
  );

  const totalTargetAsUnderlying = amountsTargetIn
    .concat(amountsTargetOut)
    .concat(amountsUnderlyingIn)
    .concat(amountsUnderlyingOut)
    .reduce((acc, amt, i) => acc.plus(amt.times(scales[i])), new BigNumber(0));

  return totalTargetAsUnderlying;
}

export async function getZeroCostBasis(
  series: SeriesInitialized,
  account: Account
): Promise<[BigNumber, BigNumber, BigNumber]> {
  const [balance, decimals] = await getBalance(series.zero, account.address);
  if (balance.lte(0)) return [balance, decimals, new BigNumber(0)];
  const [divider, adapter] = await Promise.all([
    getContract("Divider"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const [_redeemEvents] = await Promise.all([
    divider.queryFilter(divider.filters.ZeroRedeemed(series.adapter, series.maturity.unix(), null)),
  ]);
  const [totalPricePurchasedInUnderlying, _amountRedeemedUnderlying] = await Promise.all([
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
  const amountRedeemedUnderlying = _amountRedeemedUnderlying.reduce(
    (acc, curr) => acc.plus(curr),
    new BigNumber(0)
  );
  const costBasis = totalPricePurchasedInUnderlying.minus(amountRedeemedUnderlying);

  return [balance, decimals, costBasis];
}

export async function getAllPositions(account: Account, targetName?: string): Promise<Position[]> {
  const [
    vault,
    periphery,
    adapterBuilder,
    spaceBuilder,
    tokenBuilder,
    claimBuilder,
    cachedPositions,
    dayAgoBlockNum,
  ] = await Promise.all([
    getContract("Vault"),
    getContract("Periphery"),
    getContractBuilder("BaseAdapter"),
    getContractBuilder("Space"),
    getContractBuilder("Token"),
    getContractBuilder("Claim"),
    graphApi.getPositions(account.address, targetName),
    getBlockFinder().getNearestBlockAfterTimestamp(dayjs().subtract(1, "day").unix()),
  ]);

  const { lpsharePositions, zeroPositions, claimPositions } = cachedPositions;
  const series = [...lpsharePositions, ...zeroPositions, ...claimPositions].reduce<{
    [id: string]: GraphPosition["series"];
  }>((series, position) => ({ ...series, [position.series.id]: position.series }), {});
  const _latestRates = backendApi.getLatestRates(Object.values(series).map((s) => s.targetName));
  const _seriesData = Promise.all(
    Object.values(series).map(async (series) => {
      const scale = adapterBuilder(series.adapter)
        .callStatic.scale()
        .then((s) => ethersToBn(s, SENSE_FIXED_PRECISION));
      const ts = spaceBuilder(series.pool.address)
        .ts()
        .then((ts) => ethersToBn(ts, SENSE_FIXED_PRECISION));
      const poolData = vault
        .getPoolTokens(series.pool.poolId)
        .then(async ([tokens, balances]) => {
          const tIdx = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
          return {
            targetBalance: balances[tIdx],
            zeroBalance: balances[1 - tIdx],
          };
        })
        .then(async (balances: { targetBalance: ethers.BigNumber; zeroBalance: ethers.BigNumber }) => {
          const targetPerZero = await getZeroPrice(
            spaceBuilder(series.pool.address),
            series.pool.poolId,
            series.zero,
            series.target,
            balances.zeroBalance,
            balances.targetBalance
          );
          return {
            targetBalance: ethersToBn(balances.targetBalance, series.decimals),
            zeroBalance: ethersToBn(balances.zeroBalance, series.decimals),
            targetPerZero,
          };
        });
      const pastPoolData = vault
        .getPoolTokens(series.pool.poolId, { blockTag: dayAgoBlockNum.number })
        .then(async ([tokens, balances]) => {
          const tIdx = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
          return {
            pastTargetBalance: ethersToBn(balances[tIdx], series.pool.decimals),
            pastZeroBalance: ethersToBn(balances[1 - tIdx], series.pool.decimals),
          };
        })
        .catch(() => ({}));
      const totalSupply = tokenBuilder(series.pool.address)
        .totalSupply()
        .then((s: ethers.BigNumber) => ethersToBn(s, series.pool.decimals));
      return Promise.all([scale, poolData, pastPoolData, totalSupply, ts]).then(
        ([scale, poolData, pastPoolData, totalSupply, ts]) => ({
          ...series,
          maturity: dayjs.unix(series.maturity),
          issuanceFee: new BigNumber(series.issuanceFee),
          scale,
          ts,
          pool: { ...series.pool, ...poolData, totalSupply, ...pastPoolData, ts },
        })
      );
    })
  ).then((res) =>
    res.reduce<{ [id: string]: typeof res[number] }>((acc, data) => ({ ...acc, [data.id]: data }), {})
  );

  const _lpShares = Promise.all(
    lpsharePositions.map(async (position) => {
      const balance = await tokenBuilder(position.series.pool.address).balanceOf(account.address);
      const sellPrice = await periphery.callStatic
        .removeLiquidityToUnderlying(position.series.adapter, position.series.maturity, balance, [0, 0], 0)
        .then((sellPrice) => ethersToBn(sellPrice, position.series.pool.decimals))
        .catch(() => undefined); // occurs when we don't have approval
      return {
        ...position,
        balance: ethersToBn(balance, position.series.pool.decimals),
        sellPrice,
      };
    })
  );

  const _claims = Promise.all(
    claimPositions.map(async (position) => {
      const [balance, accruedYield] = await Promise.all([
        tokenBuilder(position.series.claim).balanceOf(account.address),
        claimBuilder(position.series.claim, true)
          .callStatic.collect()
          .catch(() => undefined),
      ]);
      return {
        ...position,
        balance: ethersToBn(balance, position.series.decimals),
        accruedYield: accruedYield && ethersToBn(accruedYield, position.series.decimals),
      };
    })
  );

  const _zeros = Promise.all(
    zeroPositions.map(async (position) => {
      const balance = await tokenBuilder(position.series.zero).balanceOf(account.address);
      return {
        ...position,
        balance: ethersToBn(balance, position.series.decimals),
      };
    })
  );

  const [lpShares, claims, zeros, latestRates, seriesData] = await Promise.all([
    _lpShares,
    _claims,
    _zeros,
    _latestRates,
    _seriesData,
  ]);

  return [...claims, ...zeros, ...lpShares]
    .filter((p) => p.balance.gt(0))
    .map((p) => ({
      ...p,
      apy: latestRates[p.series.targetName].earn,
      targetPrice: latestRates[p.series.targetName].price,
    }))
    .map((p) => {
      switch (p.kind) {
        case "claim":
          return toClaim(p, seriesData[p.series.id]);
        case "zero":
          return toZero(p, seriesData[p.series.id]);
        case "lpshare":
          return toLPShare(p, seriesData[p.series.id]);
      }
    });
}

function toClaim(
  claim: ClaimPosition & { accruedYield: BigNumber | undefined; balance: BigNumber; apy: number },
  series: SeriesWithData
): Claim {
  const { balance, accruedYield, apy } = claim;
  const targetPerClaim = new BigNumber(1).div(series.scale).minus(series.pool.targetPerZero);
  const totalPastYieldCollected = new BigNumber(claim.collected);
  const totalPricePurchasedInUnderlying = new BigNumber(claim.purchasePriceInUnderlying).minus(
    new BigNumber(claim.sellPriceInUnderlying)
  );
  const costBasis = totalPricePurchasedInUnderlying.minus(totalPastYieldCollected);
  const totalSellPriceInUnderlying = targetPerClaim.times(balance).times(series.scale);
  const position = targetPerClaim
    .times(balance)
    .plus(accruedYield ?? new BigNumber(0))
    .times(series.scale);
  const futurePosition = position.times(calculateYieldUntilMaturity(apy, series.maturity));
  const impliedApy = getImpreciseImpliedRate(
    series.pool.targetPerZero.times(series.scale),
    new BigNumber(1),
    series.maturity
  );

  const profitAndLoss = totalSellPriceInUnderlying
    .plus(totalPastYieldCollected)
    .plus(accruedYield ?? new BigNumber(0))
    .minus(totalPricePurchasedInUnderlying)
    .div(totalPricePurchasedInUnderlying)
    .times(100);

  return {
    kind: "claim",
    position,
    futurePosition,
    costBasis,
    profitAndLoss,
    accruedPastYield: totalPastYieldCollected,
    series,
    impliedApy,
    apy,
    accruedYieldInTarget: accruedYield,
    accruedYieldInUnderlying: accruedYield && accruedYield.times(series.scale),
    balance,
    address: series.claim,
  };
}

function toZero(zero: ZeroPosition & { balance: BigNumber; apy: number }, series: SeriesWithData): Zero {
  const { balance, apy } = zero;
  const amountRedeemedUnderlying = new BigNumber(zero.redeemed);
  const totalPricePurchasedInUnderlying = new BigNumber(zero.purchasePriceInUnderlying).minus(
    new BigNumber(zero.sellPriceInUnderlying)
  );
  const totalSellPriceInUnderlying = series.pool.targetPerZero.times(balance).times(series.scale);
  const costBasis = totalPricePurchasedInUnderlying.minus(amountRedeemedUnderlying);
  const impliedApy = getImpreciseImpliedRate(
    series.pool.targetPerZero.times(series.scale),
    new BigNumber(1),
    series.maturity
  );
  const profitAndLoss = totalSellPriceInUnderlying
    .minus(totalPricePurchasedInUnderlying)
    .div(totalPricePurchasedInUnderlying)
    .times(100);

  return {
    kind: "zero",
    position: totalSellPriceInUnderlying,
    futurePosition: balance,
    impliedApy,
    costBasis,
    profitAndLoss,
    apy,
    series,
    balance,
    address: series.zero,
  };
}

function toLPShare(
  lpShare: LpSharePosition & {
    balance: BigNumber;
    sellPrice: BigNumber | undefined;
    apy: number;
    targetPrice: number;
  },
  series: SeriesWithData
): LPShare {
  const { balance, sellPrice, series: _series } = lpShare;
  const lpTotalSupply = series.pool.totalSupply;

  const totalPricePurchasedInUnderlying = new BigNumber(lpShare.purchasePriceInUnderlying).minus(
    new BigNumber(lpShare.sellPriceInUnderlying)
  );
  const poolTargetBalance = series.pool.targetBalance;
  const poolZeroBalance = series.pool.zeroBalance;
  const share = balance.div(lpTotalSupply);
  const position = poolTargetBalance
    .plus(poolZeroBalance.times(series.pool.targetPerZero))
    .div(lpTotalSupply)
    .times(balance)
    .times(series.scale);
  const poolApy = calculatePoolApy(
    series.pool.ts,
    series.pool.targetPerZero,
    lpShare.apy ?? 0,
    series.scale,
    series.maturity,
    { zero: series.pool.zeroBalance, target: series.pool.targetBalance },
    series.pool.pastZeroBalance && series.pool.pastTargetBalance
      ? { zero: series.pool.pastZeroBalance, target: series.pool.pastTargetBalance }
      : undefined
  );
  const poolTvl = poolZeroBalance
    .times(series.pool.targetPerZero)
    .plus(poolTargetBalance)
    .times(lpShare.targetPrice);

  const costBasis = totalPricePurchasedInUnderlying;
  const profitAndLoss =
    sellPrice &&
    sellPrice.minus(totalPricePurchasedInUnderlying).div(totalPricePurchasedInUnderlying).times(100);
  return {
    kind: "lpshare",
    share,
    series,
    address: _series.pool.address,
    costBasis,
    profitAndLoss,
    position,
    balance,
    poolApy,
    poolTvl,
  };
}

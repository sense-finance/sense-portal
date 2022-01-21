import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, getContractBuilder } from "@/lib/contracts";
import { SeriesInitialized, Position, Account, Claim, Zero, LPShare } from "@/types/models";
import { ONE_YEAR_SECONDS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import {
  getPositions,
  Position as GraphPosition,
  ZeroPosition,
  ClaimPosition,
  LpSharePosition,
} from "@/lib/api/graph";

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
  space,
  poolId: string,
  tokenIn: string,
  tokenOut: string,
  poolInBalance: ethers.BigNumber,
  poolOutBalance: ethers.BigNumber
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

interface PoolData {
  targetBalance: BigNumber;
  zeroBalance: BigNumber;
  targetPerZero: BigNumber;
}

async function getPoolData(vault, spaceBuilder, series: GraphPosition["series"]): Promise<PoolData> {
  const space = spaceBuilder(series.pool.address);
  return vault.getPoolTokens(series.pool.poolId).then(async ([tokens, balances]) => {
    const tIndex = tokens.findIndex((t) => t.toLowerCase() === series.target.toLowerCase());
    const zeroBalance = balances[1 - tIndex];
    const targetBalance = balances[tIndex];
    const targetPerZero = await getZeroPriceForPool(
      space,
      series.pool.poolId,
      series.zero,
      series.target,
      zeroBalance,
      targetBalance
    );
    return {
      zeroBalance: ethersToBn(zeroBalance, series.decimals),
      targetBalance: ethersToBn(targetBalance, series.decimals),
      targetPerZero,
    };
  });
}

interface WithData<P extends GraphPosition> {
  apy: number;
  series: P["series"] & {
    scale: BigNumber;
    pool: P["series"]["pool"] & PoolData & { totalSupply: BigNumber };
  };
}

type HasData<P extends GraphPosition> = WithData<P> & P;

function addData<P extends GraphPosition>(
  p: P,
  apy: number,
  data: { scale: BigNumber; pool: PoolData & { totalSupply: BigNumber } }
): HasData<P> {
  return {
    ...p,
    series: {
      ...p.series,
      scale: data.scale,
      pool: {
        ...p.series.pool,
        ...data.pool,
      },
    },
    apy: apy,
  };
}

export async function getAllPositions(account: Account, targetName?: string): Promise<Position[]> {
  const [vault, periphery, adapterBuilder, spaceBuilder, tokenBuilder, claimBuilder, cachedPositions] =
    await Promise.all([
      getContract("Vault"),
      getContract("Periphery"),
      getContractBuilder("BaseAdapter"),
      getContractBuilder("Space"),
      getContractBuilder("Token"),
      getContractBuilder("Claim"),
      getPositions(account.address, targetName),
    ]);

  const { lpsharePositions, zeroPositions, claimPositions } = cachedPositions;
  const _allPositions = [...lpsharePositions, ...zeroPositions, ...claimPositions];
  const series = _allPositions.reduce<{ [id: string]: GraphPosition["series"] }>(
    (series, position) => ({ ...series, [position.series.id]: position.series }),
    {}
  );
  const targets = Object.values(series).map((s) => s.targetName);
  const _latestRates = fetch(
    targets.reduce((q, t) => `${q}tickers=${t}&`, `/api/v0.1/rates/latest?`).slice(0, -1)
  ).then(async (res) => {
    if (!res.ok) return {};
    const body = await res.json();
    if (body.error) return {};
    return body.reduce((acc, rate) => ({ ...acc, [rate.ticker]: rate.earn }), {});
  });

  const _seriesData = Promise.all(
    Object.values(series).map(async (series) => {
      const scale = adapterBuilder(series.adapter)
        .callStatic.scale()
        .then((s) => ethersToBn(s, SENSE_FIXED_PRECISION));
      const poolData = getPoolData(vault, spaceBuilder, series);
      const totalSupply = tokenBuilder(series.pool.address)
        .totalSupply()
        .then((s: ethers.BigNumber) => ethersToBn(s, series.pool.decimals));
      return Promise.all([scale, poolData, totalSupply]).then(([scale, poolData, totalSupply]) => ({
        id: series.id,
        scale,
        pool: { ...poolData, totalSupply },
      }));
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
        tokenBuilder(position.series.pool.address).balanceOf(account.address),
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

  const c = claims
    .filter((p) => p.balance.gt(0))
    .map((p) => toClaim(addData(p, latestRates[p.series.targetName], seriesData[p.series.id])));

  const z = zeros
    .filter((p) => p.balance.gt(0))
    .map((p) => toZero(addData(p, latestRates[p.series.targetName], seriesData[p.series.id])));

  const l = lpShares
    .filter((p) => p.balance.gt(0))
    .map((p) => toLPShare(addData(p, latestRates[p.series.targetName], seriesData[p.series.id])));

  return [...c, ...z, ...l];
}

function toClaim(
  claim: HasData<ClaimPosition> & { accruedYield: BigNumber | undefined; balance: BigNumber }
): Claim {
  const { balance, accruedYield, series, apy } = claim;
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
    maturity: dayjs.unix(series.maturity),
    series: { ...series, maturity: dayjs.unix(series.maturity) },
    apy,
    accruedYieldInTarget: accruedYield,
    accruedYieldInUnderlying: accruedYield && accruedYield.times(series.scale),
    balance,
    address: series.claim,
  };
}

function toZero(zero: HasData<ZeroPosition> & { balance: BigNumber }): Zero {
  const { series, balance, apy } = zero;
  const amountRedeemedUnderlying = new BigNumber(zero.redeemed);
  const totalPricePurchasedInUnderlying = new BigNumber(zero.purchasePriceInUnderlying).minus(
    new BigNumber(zero.sellPriceInUnderlying)
  );
  const totalSellPriceInUnderlying = series.pool.targetPerZero.times(balance).times(series.scale);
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
    maturity: dayjs.unix(series.maturity),
    series: { ...series, maturity: dayjs.unix(series.maturity) },
    balance,
    address: series.zero,
  };
}

function toLPShare(
  lpShare: HasData<LpSharePosition> & { balance: BigNumber; sellPrice: BigNumber | undefined }
): LPShare {
  const { series, balance, sellPrice } = lpShare;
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
  const costBasis = totalPricePurchasedInUnderlying;
  const profitAndLoss =
    sellPrice &&
    sellPrice.minus(totalPricePurchasedInUnderlying).div(totalPricePurchasedInUnderlying).times(100);

  return {
    kind: "lpshare",
    share,
    maturity: dayjs.unix(series.maturity),
    series: { ...series, maturity: dayjs.unix(series.maturity) },
    address: series.pool.address,
    costBasis,
    profitAndLoss,
    position,
    balance,
    pool: {
      id: series.pool.poolId,
      address: series.pool.address,
      targetBalance: poolTargetBalance,
      zeroBalance: poolZeroBalance,
      series: { ...series, maturity: dayjs.unix(series.maturity), issuanceFee: new BigNumber(0) },
    },
  };
}

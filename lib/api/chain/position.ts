import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, getContractBuilder } from "@/lib/contracts";
import {
  SeriesWithPool,
  SeriesInitialized,
  Position,
  YT,
  PT,
  LPShare,
  SwapKind,
  Pool,
  ARShare,
} from "@/types/models";
import { ONE_YEAR_SECONDS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import {
  Position as GraphPosition,
  PTPosition,
  YTPosition,
  LpSharePosition,
  AutoRollerPosition,
} from "@/lib/api/graph";
import { graphApi, backendApi, chainApi } from "@/lib/api";
import { getBalance } from "@/lib/api/chain/token";
import { getNetwork } from "@/lib/network";
import { targetToTicker } from "@/lib/utils";

import { calculatePoolApy } from "./pool";

import globalLog from "@/lib/logger";
import { Either, isRight, left, right } from "@/lib/either";

const log = globalLog.getLogger("api/chain/position.ts");

export function calculateYieldUntilMaturity(apy: number, maturity: dayjs.Dayjs): number {
  const timeToMaturity = maturity.diff(dayjs(), "s");
  // We are past maturity.
  if (timeToMaturity < 0) return 0;

  const _t = timeToMaturity / ONE_YEAR_SECONDS;
  return (1 + apy / 100) ** _t;
}

// Returns the amount of Yield Tokens issued per target, after fees
export async function getYTsIssuedPerTarget(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const adapter = await getContractByAddressAndAbi(series.adapter, "BaseAdapter");
  const _scale = await adapter.callStatic.scale(opts);
  const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
  const underlyingIn = new BigNumber(1).times(scale);
  const ytsOut = underlyingIn.minus(underlyingIn.times(series.issuanceFee));
  return ytsOut;
}

// Returns the amount of target after combining 1 yt and 1 pt, afer fees.
async function getTargetPerPTAndYTCombined(
  series: SeriesInitialized,
  opts: { blockTag?: number } = {}
): Promise<BigNumber> {
  const adapter = await getContractByAddressAndAbi(series.adapter, "BaseAdapter");
  const scale = await adapter.callStatic.scale(opts);
  return new BigNumber(1).div(ethersToBn(scale, SENSE_FIXED_PRECISION));
}

export async function getYTPerTarget(
  series: SeriesWithPool,
  opts: { blockTag?: number } = {}
): Promise<BigNumber | null> {
  const [ytsIssuedPerTarget, targetPerPT] = await Promise.all([
    getYTsIssuedPerTarget(series, opts),
    getTargetPerPT(series, opts),
  ]);
  // let c := (1 - fee) * scale = ytsIssuedPerTarget
  // 1 target = c yts + c pts
  // 1 / c target = 1 yts + 1 pts
  // 1 pt sells for targetPerPT targets, so: 1 / c target = 1 yts + targetPerPT target
  // 1 / c - targetPerPT target = (1 - c * targetPerPT) / c target = 1 yts
  // 1 target = (c / (1 - c * targetPerPT)) yts
  return isRight(targetPerPT)
    ? ytsIssuedPerTarget.div(new BigNumber(1).minus(ytsIssuedPerTarget.times(targetPerPT.right)))
    : null;
}

export async function getTargetPerYT(
  series: SeriesWithPool,
  opts: { blockTag?: number } = {}
): Promise<BigNumber | null> {
  const [targetPerCombine, ptPerTarget] = await Promise.all([
    getTargetPerPTAndYTCombined(series, opts),
    getPTPerTarget(series, opts),
  ]);
  return ptPerTarget ? targetPerCombine.minus(new BigNumber(1).div(ptPerTarget)) : null;
}

export async function getPTPerTarget(
  series: SeriesWithPool,
  opts: { blockTag?: number } = {}
): Promise<BigNumber | null> {
  const [vault, space] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(series.pool.address, "Space"),
  ]);
  const { balances, tokens } = await vault.getPoolTokens(series.pool.poolId, opts);
  const tIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
  return _getPTPerTarget(
    space,
    series,
    {
      poolId: series.pool.poolId,
      targetBalance: balances[tIndex],
      ptBalance: balances[1 - tIndex],
    },
    opts
  );
}

export async function getTargetPerPT(
  series: SeriesWithPool,
  opts: { blockTag?: number } = {}
): Promise<Either<string, BigNumber>> {
  const [vault, space] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(series.pool.address, "Space"),
  ]);
  const { balances, tokens } = await vault.getPoolTokens(series.pool.poolId, opts);
  const tIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
  return _getTargetPerPT(
    space,
    series,
    {
      poolId: series.pool.poolId,
      targetBalance: balances[tIndex],
      ptBalance: balances[1 - tIndex],
    },
    opts
  );
}

export async function _getPTPerTarget(
  space: ethers.Contract,
  series: { target: string; pt: string; decimals: number },
  pool: { poolId: string; targetBalance: ethers.BigNumber; ptBalance: ethers.BigNumber },
  opts: { blockTag?: number } = {}
): Promise<BigNumber | null> {
  if (pool.targetBalance.eq(0) || pool.ptBalance.eq(0)) return null;
  const amount = ethers.BigNumber.from("1").mul(
    ethers.BigNumber.from("10").pow(series.decimals > 12 ? series.decimals - 6 : series.decimals - 2)
  );
  const swappedOut = await onSwap(
    space,
    SwapKind.GIVEN_IN,
    pool.poolId,
    amount,
    series.target,
    series.pt,
    pool.targetBalance,
    pool.ptBalance,
    opts
  );
  return swappedOut ? ethersToBn(swappedOut, series.decimals).div(ethersToBn(amount, series.decimals)) : null;
}

export async function _getTargetPerPT(
  space: ethers.Contract,
  series: { target: string; pt: string; decimals: number },
  pool: { poolId: string; targetBalance: ethers.BigNumber; ptBalance: ethers.BigNumber },
  opts: { blockTag?: number } = {}
): Promise<Either<string, BigNumber>> {
  if (pool.ptBalance.eq(0)) return left(`The pool ${pool.poolId} has a PT balance of zero.`);

  const amount = ethers.BigNumber.from("1").mul(
    ethers.BigNumber.from("10").pow(series.decimals > 12 ? series.decimals - 6 : series.decimals - 2)
  );

  const swappedIn = await onSwap(
    space,
    SwapKind.GIVEN_OUT,
    pool.poolId,
    amount,
    series.pt,
    series.target,
    pool.ptBalance,
    pool.targetBalance,
    opts
  );

  return swappedIn
    ? right(ethersToBn(amount, series.decimals).div(ethersToBn(swappedIn, series.decimals)))
    : left(`Trying to get the Target per PT price failed for pool ${pool.poolId}.`);
}

export async function swapTargetForPT(
  series: SeriesInitialized,
  pool: Pool,
  amount: BigNumber,
  swapKind: SwapKind = SwapKind.GIVEN_IN
): Promise<BigNumber | null> {
  const [vault, space] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(pool.address, "Space"),
  ]);
  const { balances, tokens } = await vault.getPoolTokens(pool.poolId);
  const tIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
  const swappedOut = await onSwap(
    space,
    swapKind,
    pool.poolId,
    bnToEthers(amount, series.decimals),
    series.target,
    series.pt,
    balances[tIndex],
    balances[1 - tIndex]
  );
  return swappedOut ? ethersToBn(swappedOut, series.decimals) : null;
}

export async function swapPTForTarget(
  series: SeriesInitialized,
  pool: Pool,
  amount: BigNumber,
  swapKind: SwapKind = SwapKind.GIVEN_IN
): Promise<BigNumber | null> {
  const [vault, space] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(pool.address, "Space"),
  ]);
  const { balances, tokens } = await vault.getPoolTokens(pool.poolId);
  const tIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
  const swappedOut = await onSwap(
    space,
    swapKind,
    pool.poolId,
    bnToEthers(amount, series.decimals),
    series.pt,
    series.target,
    balances[1 - tIndex],
    balances[tIndex]
  );
  return swappedOut ? ethersToBn(swappedOut, series.decimals) : null;
}

// Get Principal Token price. Returns `undefined` if there is insufficient liquidity to
// calculate the price.
async function onSwap(
  space: ethers.Contract,
  swapKind: SwapKind,
  poolId: string,
  amount: ethers.BigNumber,
  tokenIn: string,
  tokenOut: string,
  poolInBalance: ethers.BigNumber,
  poolOutBalance: ethers.BigNumber,
  opts: { blockTag?: number } = {}
): Promise<ethers.BigNumber | null> {
  try {
    const request = {
      kind: swapKind,
      tokenIn: tokenIn,
      tokenOut: tokenOut,
      amount,
      poolId,
      // Space doesn't directly use any of the following data from `SwapRequest`,
      // so the values don't matter as much, but we need to fill them so that
      // ethers can encode the params correctly
      lastChangeBlock: 0,
      from: ethers.constants.AddressZero,
      to: ethers.constants.AddressZero,
      userData: "0x",
    };
    const swappedAmount = await space.callStatic.onSwap(request, poolInBalance, poolOutBalance, opts);
    if (swappedAmount.gt(poolOutBalance)) return null;
    return swappedAmount;
  } catch (e) {
    log.error("onSwap failed with error:", e);
    return null;
  }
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
    underlyingVolume: BigNumber;
    targetBalance: BigNumber;
    ptBalance: BigNumber;
    targetPerPT: BigNumber;
    ptPerTarget: BigNumber;
    totalSupply: BigNumber;
    impliedApy: BigNumber;
  } & SeriesWithPool["pool"];
}

export async function calculatePurchasePricePTs(
  series: SeriesInitialized,
  address: string,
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
        address,
        poolId,
        null,
        null,
        null,
        null,
        ethers.utils.defaultAbiCoder.encode(["bytes4"], [periphery.interface.getSighash("swapTargetForPTs")])
      )
    ),
    periphery.queryFilter(
      periphery.filters.Swapped(
        address,
        poolId,
        null,
        null,
        null,
        null,
        ethers.utils.defaultAbiCoder.encode(
          ["bytes4"],
          [periphery.interface.getSighash("swapUnderlyingForPTs")]
        )
      )
    ),
    periphery.queryFilter(
      periphery.filters.Swapped(
        address,
        poolId,
        null,
        null,
        null,
        null,
        ethers.utils.defaultAbiCoder.encode(["bytes4"], [periphery.interface.getSighash("swapPTsForTarget")])
      )
    ),
    periphery.queryFilter(
      periphery.filters.Swapped(
        address,
        poolId,
        null,
        null,
        null,
        null,
        ethers.utils.defaultAbiCoder.encode(
          ["bytes4"],
          [periphery.interface.getSighash("swapPTsForUnderlying")]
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

export async function getPTCostBasis(
  series: SeriesInitialized,
  address: string
): Promise<[BigNumber, BigNumber, BigNumber]> {
  const [balance, decimals] = await getBalance(series.pt, address);
  if (balance.lte(0)) return [balance, decimals, new BigNumber(0)];
  const [divider, adapter] = await Promise.all([
    getContract("Divider"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const [_redeemEvents] = await Promise.all([
    divider.queryFilter(divider.filters.PTRedeemed(series.adapter, series.maturity.unix(), null)),
  ]);
  const [totalPricePurchasedInUnderlying, _amountRedeemedUnderlying] = await Promise.all([
    calculatePurchasePricePTs(series, address, decimals.toNumber()),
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

export async function getAllPositions(
  address: string,
  targetName?: string,
  maturity?: dayjs.Dayjs
): Promise<Position[]> {
  const [
    vault,
    periphery,
    adapterBuilder,
    spaceBuilder,
    tokenBuilder,
    ytBuilder,
    autoRollerBuilder,
    cachedPositions,
  ] = await Promise.all([
    getContract("Vault"),
    getContract("Periphery"),
    getContractBuilder("BaseAdapter"),
    getContractBuilder("Space"),
    getContractBuilder("Token"),
    getContractBuilder("YT"),
    getContractBuilder("AutoRoller"),
    graphApi.getPositions(getNetwork(), address, targetName, maturity?.unix()),
  ]);

  const { lpsharePositions, ptpositions, ytpositions, autoRollerPositions } = cachedPositions;
  const positions = [...lpsharePositions, ...ptpositions, ...ytpositions, ...autoRollerPositions];

  const seriesMap = new Map<string, GraphPosition["series"]>();
  for (const position of positions) {
    if (seriesMap.has(position.series.id)) continue;
    seriesMap.set(position.series.id, position.series);
  }

  const seriesList = Array.from(seriesMap.values());
  const _latestRates = backendApi.getLatestRates(seriesList.map((s) => s.targetName));
  const _latestPricesUSD = backendApi.getLatestPrices(seriesList.map((s) => s.underlyingName));
  const _seriesData = Promise.all(
    seriesList.map(async (series) => {
      const scale = adapterBuilder(series.adapter)
        .callStatic.scale()
        .then((s) => ethersToBn(s, SENSE_FIXED_PRECISION));
      const ts = spaceBuilder(series.pool.address)
        .ts()
        .then((ts) => ethersToBn(ts, SENSE_FIXED_PRECISION));
      const initScale = chainApi.getPoolInitScale(series.pool);
      const poolData = vault
        .getPoolTokens(series.pool.poolId)
        .then(async ([tokens, balances]) => {
          const tIdx = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
          return {
            targetBalance: balances[tIdx],
            ptBalance: balances[1 - tIdx],
          };
        })
        .then(async (balances: { targetBalance: ethers.BigNumber; ptBalance: ethers.BigNumber }) => {
          const space = spaceBuilder(series.pool.address);
          const [targetPerPT, ptPerTarget] = await Promise.all([
            _getTargetPerPT(space, series, {
              poolId: series.pool.poolId,
              targetBalance: balances.targetBalance,
              ptBalance: balances.ptBalance,
            }),
            _getPTPerTarget(space, series, {
              poolId: series.pool.poolId,
              targetBalance: balances.targetBalance,
              ptBalance: balances.ptBalance,
            }),
          ]);
          return {
            targetBalance: ethersToBn(balances.targetBalance, series.decimals),
            ptBalance: ethersToBn(balances.ptBalance, series.decimals),
            targetPerPT: isRight(targetPerPT) ? targetPerPT.right : null,
            ptPerTarget,
          };
        });

      const totalSupply = tokenBuilder(series.pool.address)
        .totalSupply()
        .then((s: ethers.BigNumber) => ethersToBn(s, series.pool.decimals));
      return Promise.all([scale, poolData, totalSupply, ts, initScale]).then(
        ([scale, poolData, totalSupply, ts, initScale]) => ({
          ...series,
          maturity: dayjs.unix(series.maturity),
          issuance: dayjs.unix(series.issuance),
          issuanceFee: new BigNumber(series.issuanceFee),
          scale,
          ts,
          pool: {
            ...series.pool,
            ...poolData,
            totalSupply,
            ts,
            underlyingVolume: new BigNumber(series.pool.underlyingVolume),
            impliedApy: chainApi._calculateImpliedRate(
              poolData.ptBalance,
              poolData.targetBalance,
              totalSupply,
              new BigNumber(1).div(ts),
              initScale
            ),
          },
        })
      );
    })
  ).then((res) =>
    res.reduce<{ [id: string]: typeof res[number] }>((acc, data) => ({ ...acc, [data.id]: data }), {})
  );

  const _lpShares = Promise.all(
    lpsharePositions.map(async (position) => {
      const balance = await tokenBuilder(position.series.pool.address).balanceOf(address);
      const sellPrice = await periphery.callStatic
        .removeLiquidityAndUnwrapTarget(
          position.series.adapter,
          position.series.maturity,
          balance,
          [0, 0],
          0,
          true
        )
        .then((sellPrice) => ethersToBn(sellPrice.uBal, position.series.pool.decimals))
        .catch(() => undefined); // occurs when we don't have approval
      return {
        ...position,
        balance: ethersToBn(balance, position.series.pool.decimals),
        sellPrice,
      };
    })
  );

  const _yts = Promise.all(
    ytpositions.map(async (position) => {
      const [balance, accruedYield] = await Promise.all([
        tokenBuilder(position.series.yt).balanceOf(address),
        ytBuilder(position.series.yt, true)
          .callStatic.collect()
          .catch(() => undefined),
      ]);
      return {
        ...position,
        balance: ethersToBn(balance, position.series.decimals),
        accruedYield: accruedYield ? ethersToBn(accruedYield, position.series.decimals) : new BigNumber(0),
      };
    })
  );

  const _pts = Promise.all(
    ptpositions.map(async (position) => {
      const balance = await tokenBuilder(position.series.pt).balanceOf(address);
      return {
        ...position,
        balance: ethersToBn(balance, position.series.decimals),
      };
    })
  );

  const _autoRollers = Promise.all(
    autoRollerPositions.map(async (position) => {
      const [balance, autoRollerContract] = await Promise.all([
        tokenBuilder(position.autoRoller.id).balanceOf(address),
        autoRollerBuilder(position.autoRoller.id, true),
      ]);

      const [redeemSellPrice, ejectResponse] = await Promise.all([
        autoRollerContract.previewRedeem(balance),
        autoRollerContract.callStatic.eject(balance, address, address),
      ]);

      const sellPrice = redeemSellPrice || ejectResponse.assets || new BigNumber(0);

      return {
        ...position,
        balance: ethersToBn(balance, position.series.decimals),
        sellPrice: ethersToBn(sellPrice, position.series.decimals),
      };
    })
  );

  const [lpShares, yts, pts, autoRollers, latestRates, latestPrices, seriesData] = await Promise.all([
    _lpShares,
    _yts,
    _pts,
    _autoRollers,
    _latestRates,
    _latestPricesUSD,
    _seriesData,
  ]);

  return [...yts, ...pts, ...lpShares, ...autoRollers]
    .filter((p) => p.balance.gt(0))
    .map((p) => ({
      ...p,
      apy: latestRates[targetToTicker(p.series.targetName)].earn,
      targetPrice: latestRates[targetToTicker(p.series.targetName)].price,
      underlyingPriceUSD: latestPrices[p.series.underlyingName],
    }))
    .map((p) => {
      switch (p.kind) {
        case "yt":
          return toYT(p, seriesData[p.series.id]);
        case "pt":
          return toPT(p, seriesData[p.series.id]);
        case "lpshare":
          return toLPShare(p, seriesData[p.series.id]);
        case "autoroller":
          return toARShare(p, seriesData[p.series.id]);
      }
    });
}

function toYT(
  yt: YTPosition & {
    accruedYield: BigNumber;
    balance: BigNumber;
    apy: number;
    underlyingPriceUSD?: number;
  },
  series: SeriesWithData
): YT {
  const { balance, apy, underlyingPriceUSD, collected } = yt;
  const accruedYield = yt.accruedYield ?? new BigNumber(0);
  const targetPerYT = new BigNumber(1)
    .div(series.scale)
    .minus(new BigNumber(1).div(series.pool.ptPerTarget ?? new BigNumber(0)));
  const totalPricePurchasedInUnderlying = new BigNumber(yt.purchasePriceInUnderlying).minus(
    new BigNumber(yt.sellPriceInUnderlying)
  );
  const costBasis = totalPricePurchasedInUnderlying.minus(new BigNumber(collected));
  const isMatured = series.maturity.isBefore(dayjs());
  const positionInTarget = isMatured ? accruedYield : targetPerYT.times(balance).plus(accruedYield);
  const position = positionInTarget.times(series.scale);
  const futurePosition = position.times(calculateYieldUntilMaturity(apy, series.maturity));

  const profitAndLoss = position.div(costBasis).minus(1).times(100);
  const futureProfitAndLoss = futurePosition.div(costBasis).minus(1).times(100);

  return {
    kind: "yt",
    position,
    futurePosition,
    costBasis,
    profitAndLoss,
    futureProfitAndLoss,
    hasTransfers: yt.hasTransfers,
    accruedPastYield: yt.accruedYield,
    series,
    impliedApy: series.pool.impliedApy,
    apy,
    accruedYieldInTarget: accruedYield,
    accruedYieldInUnderlying: accruedYield && accruedYield.times(series.scale),
    balance,
    address: series.yt,
    underlyingPriceUSD,
  };
}

function toPT(
  pt: PTPosition & { balance: BigNumber; apy: number; underlyingPriceUSD?: number },
  series: SeriesWithData
): PT {
  const { balance, apy, underlyingPriceUSD } = pt;
  const amountRedeemedUnderlying = new BigNumber(pt.redeemed);
  const totalPricePurchasedInUnderlying = new BigNumber(pt.purchasePriceInUnderlying).minus(
    new BigNumber(pt.sellPriceInUnderlying)
  );
  const totalSellPriceInUnderlying =
    series.pool.targetPerPT?.times(balance).times(series.scale) ?? new BigNumber(0);
  const costBasis = totalPricePurchasedInUnderlying.minus(amountRedeemedUnderlying);
  const profitAndLoss = totalSellPriceInUnderlying
    .minus(totalPricePurchasedInUnderlying)
    .div(totalPricePurchasedInUnderlying)
    .times(100);

  const avgProfit = balance.div(costBasis).minus(1).times(100);

  return {
    kind: "pt",
    position: totalSellPriceInUnderlying,
    futurePosition: balance,
    impliedApy: series.pool.impliedApy,
    costBasis,
    profitAndLoss,
    hasTransfers: pt.hasTransfers,
    apy,
    series,
    balance,
    address: series.pt,
    avgProfit,
    underlyingPriceUSD,
  };
}

function toLPShare(
  lpShare: LpSharePosition & {
    balance: BigNumber;
    sellPrice?: BigNumber;
    apy: number;
    targetPrice: number;
    underlyingPriceUSD?: number;
  },
  series: SeriesWithData
): LPShare {
  const { balance, sellPrice, underlyingPriceUSD, series: _series } = lpShare;
  const lpTotalSupply = series.pool.totalSupply;

  const costBasis = new BigNumber(lpShare.purchasePriceInUnderlying).minus(
    new BigNumber(lpShare.sellPriceInUnderlying)
  );
  const poolTargetBalance = series.pool.targetBalance;
  const poolPTBalance = series.pool.ptBalance;
  const share = balance.div(lpTotalSupply).times(100);
  // If we have the actual sell price of the LP Shares, then use that, but
  // otherwise use our estimate.
  const position =
    sellPrice ||
    poolTargetBalance
      .plus(poolPTBalance.times(series.pool.targetPerPT ?? new BigNumber(0)))
      .div(lpTotalSupply)
      .times(balance)
      .times(series.scale);
  const poolApy = calculatePoolApy(
    new BigNumber(series.pool.impliedApy),
    series.pool.targetPerPT ?? new BigNumber(0),
    lpShare.apy ?? 0,
    series.scale,
    series.maturity,
    series.issuance,
    series.pool.underlyingVolume,
    { pt: series.pool.ptBalance, target: series.pool.targetBalance }
  );
  const poolTvl = poolPTBalance
    .times(series.pool.targetPerPT ?? new BigNumber(0))
    .plus(poolTargetBalance)
    .times(lpShare.targetPrice);

  const profitAndLoss = position.div(costBasis).minus(1).times(100);
  return {
    kind: "lpshare",
    share,
    series,
    address: _series.pool.address,
    costBasis,
    hasTransfers: lpShare.hasTransfers,
    profitAndLoss,
    position,
    balance,
    poolApy,
    poolTvl,
    underlyingPriceUSD,
  };
}

function toARShare(
  arShare: AutoRollerPosition & {
    sellPrice: BigNumber;
    balance: BigNumber;
    apy: number;
    targetPrice: number;
    underlyingPriceUSD?: number;
  },
  series: SeriesWithData
): ARShare {
  const { balance, underlyingPriceUSD, series: _series } = arShare;
  const lpTotalSupply = series.pool.totalSupply;

  const position = arShare.sellPrice;
  const costBasis = new BigNumber(arShare.purchasePriceInUnderlying).minus(
    new BigNumber(arShare.sellPriceInUnderlying)
  );
  const poolTargetBalance = series.pool.targetBalance;
  const poolPTBalance = series.pool.ptBalance;
  const share = balance.div(lpTotalSupply).times(100);
  const poolApy = calculatePoolApy(
    new BigNumber(series.pool.impliedApy),
    series.pool.targetPerPT ?? new BigNumber(0),
    arShare.apy ?? 0,
    series.scale,
    series.maturity,
    series.issuance,
    series.pool.underlyingVolume,
    { pt: series.pool.ptBalance, target: series.pool.targetBalance }
  );
  const poolTvl = poolPTBalance
    .times(series.pool.targetPerPT ?? new BigNumber(0))
    .plus(poolTargetBalance)
    .times(arShare.targetPrice);

  const profitAndLoss = position.div(costBasis).minus(1).times(100);
  return {
    kind: "autoroller",
    autoRoller: {
      id: arShare.autoRoller.id,
      cooldown: dayjs(arShare.autoRoller.cooldown),
      lastSettle: dayjs(arShare.autoRoller.lastSettle),
    },
    share,
    series,
    address: _series.pool.address,
    costBasis,
    hasTransfers: arShare.hasTransfers,
    profitAndLoss,
    position,
    balance,
    poolApy,
    poolTvl,
    underlyingPriceUSD,
  };
}

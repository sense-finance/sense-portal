import BigNumber from "bignumber.js";
import {
  AdapterMeta,
  AutoRoller,
  AutoRollerPosition,
  Pool,
  Position,
  PTPosition,
  RawAutoRollerPosition,
  RawPosition,
  RawPTPosition,
  RawYTPosition,
  Series,
  YTPosition,
} from "./types";

import * as Models from "@/types/models";
import { dayjs } from "@/lib/dayjs";
import { DEPRECATED_ADAPTERS } from "@/lib/constants";

export function toPool(pool: Pool): Models.Pool {
  return {
    ...pool,
    targetBalance: new BigNumber(pool.targetBalance),
    pTBalance: new BigNumber(pool.pTBalance),
    ts: new BigNumber(pool.ts),
    impliedRate: new BigNumber(pool.impliedRate),
    initScale: new BigNumber(pool.initScale),
    underlyingVolume: new BigNumber(pool.underlyingVolume),
    lpShareTotalSupply: new BigNumber(pool.lpShareTotalSupply),
  };
}

export function toSeries(series: Series): Models.SeriesInitialized {
  return {
    ...series,
    issuance: dayjs.unix(series.issuance),
    maturity: dayjs.unix(series.maturity),
    issuanceFee: new BigNumber(series.issuanceFee),
    scaleAtMaturity: new BigNumber(series.mscale),
  };
}

export function toAutoRoller(ar: AutoRoller): Models.AutoRoller {
  return {
    ...ar,
    address: ar.id,
    cooldown: dayjs.duration(ar.cooldown, "second"),
    lastSettle: ar.lastSettle === 0 ? null : dayjs.unix(ar.lastSettle),
    pool: ar.pool && {
      ...ar.pool,
      series: { ...ar.pool.series, maturity: dayjs.unix(ar.pool.series.maturity) },
    },
  };
}

export function toAdapterMeta(adapter: AdapterMeta): Models.AdapterMeta {
  return {
    ...adapter,
    issuanceFee: new BigNumber(adapter.issuanceFee).times(100),
    stakeSize: new BigNumber(adapter.stakeSize),
    minm: Number.parseInt(adapter.minm),
    maxm: Number.parseInt(adapter.maxm),
    tilt: new BigNumber(adapter.tilt),
    level: Number.parseInt(adapter.level),
    autoRollers: adapter.autoRollers.map(toAutoRoller),
    deprecated: DEPRECATED_ADAPTERS.includes(adapter.id),
  };
}

export function toPosition(position: RawPosition): Position {
  return {
    ...position,
    sellPriceInUnderlying: new BigNumber(position.sellPriceInUnderlying),
    purchasePriceInUnderlying: new BigNumber(position.purchasePriceInUnderlying),
    totalAmount: new BigNumber(position.totalAmount),
    series: { ...toSeries(position.series), pool: toPool(position.series.pool) },
  };
}

export function toYTPosition(p: RawYTPosition): YTPosition {
  return {
    ...toPosition(p),
    kind: "yt",
    collected: new BigNumber(p.collected),
  };
}

export function toPTPosition(p: RawPTPosition): PTPosition {
  return {
    ...toPosition(p),
    kind: "pt",
    redeemed: new BigNumber(p.redeemed),
  };
}

export function toAutoRollerPosition(p: RawAutoRollerPosition): AutoRollerPosition {
  return {
    ...toPosition({ ...p, series: { ...p.autoRoller.pool.series, pool: p.autoRoller.pool } }),
    kind: "autoroller",
    autoRoller: toAutoRoller(p.autoRoller),
  };
}

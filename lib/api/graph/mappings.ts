import BigNumber from "bignumber.js";
import {
  AdapterMeta,
  RLV,
  RLVPosition,
  Pool,
  Position,
  PTPosition,
  RawRLVPosition,
  RawPosition,
  RawPTPosition,
  RawYTPosition,
  Series,
  YTPosition,
} from "./types";

import * as Models from "@/types/models";
import { dayjs } from "@/lib/dayjs";
import { DEPRECATED_ADAPTERS, DEPRECATED_SERIES } from "@/lib/constants";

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
    deprecated: DEPRECATED_SERIES.includes(`${series.adapter.toLowerCase()}-${series.maturity}`),
  };
}

export function toRLV(rlv: RLV): Models.RLV {
  return {
    ...rlv,
    address: rlv.id,
    cooldown: dayjs.duration(parseInt(rlv.cooldown), "second"),
    lastSettle: rlv.lastSettle === "0" ? null : dayjs.unix(parseInt(rlv.lastSettle)),
    pool: rlv.pool && {
      ...rlv.pool,
      series: { ...rlv.pool.series, maturity: dayjs.unix(rlv.pool.series.maturity) },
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
    rlvs: adapter.rlvs.map(toRLV),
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

export function toRLVPosition(p: RawRLVPosition): RLVPosition {
  return {
    ...toPosition({ ...p, series: { ...p.rlv.pool.series, pool: p.rlv.pool } }),
    kind: "rlv",
    rlv: toRLV(p.rlv),
  };
}

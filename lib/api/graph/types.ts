import BigNumber from "bignumber.js";
import * as Models from "@/types/models";
export interface Series {
  id: string;
  target: string;
  pt: string;
  yt: string;
  sponsor: string;
  targetName: string;
  decimals: number;
  underlying: string;
  underlyingName: string;
  adapter: string;
  maturity: number;
  issuance: number;
  issuanceFee: string;
  mscale: string;
  adapterMeta: Pick<AdapterMeta, "deployer" | "number" | "id" | "target" | "verified">;
}

export interface AdapterMeta {
  id: string; // address
  deployer: string;
  number: number;
  verified: boolean;
  issuanceFee: string;
  target: string;
  targetName: string;
  stake: string;
  stakeSize: string;
  stakeSymbol: string;
  oracle: string;
  minm: string;
  maxm: string;
  tilt: string;
  level: string;
  mode: number;
  rlvs: RLV[];
}

export interface Pool {
  poolId: string;
  address: string;
  decimals: number;
  underlyingVolume: string;
  impliedRate: string;
  pTBalance: string;
  targetBalance: string;
  initScale: string;
  ts: string;
  lpShareTotalSupply: string;
  series: Series;
  rlv?: RLV;
}

export interface RLV {
  id: string;
  address: string;
  cooldown: string;
  isOnCooldown: boolean;
  lastSettle: string;
  targetDurationMonths: number;
  pool?: {
    series: {
      maturity: number;
    };
  };
}

type PositionKind = "yt" | "pt" | "lpshare" | "rlv";

export interface RawPosition {
  kind: PositionKind;
  sellPriceInUnderlying: string;
  purchasePriceInUnderlying: string;
  hasTransfers: boolean;
  totalAmount: string;
  series: Series & { pool: Pool };
}

export interface RawYTPosition extends RawPosition {
  kind: "yt";
  collected: string;
}

export interface RawPTPosition extends RawPosition {
  kind: "pt";
  redeemed: string;
}

export interface RawLpSharePosition extends RawPosition {
  kind: "lpshare";
}

export interface RawRLVPosition extends Omit<RawPosition, "series"> {
  kind: "rlv";
  rlv: RLV & { pool: Pool & { series: Series } };
}

export interface Position {
  kind: PositionKind;
  sellPriceInUnderlying: BigNumber;
  purchasePriceInUnderlying: BigNumber;
  series: Models.SeriesInitialized & { pool: Models.Pool };
  hasTransfers: boolean;
  totalAmount: BigNumber;
}

export interface YTPosition extends Position {
  kind: "yt";
  collected: BigNumber;
}

export interface PTPosition extends Position {
  kind: "pt";
  redeemed: BigNumber;
}

export interface RLVPosition extends Position {
  kind: "rlv";
  rlv: Models.RLV;
}

export interface LpSharePosition extends Position {
  kind: "lpshare";
}

type PortfolioSeries = Omit<Models.PortfolioSeries, "targetPrice">;
export interface Portfolio {
  ytpositions: YTPosition[];
  ptpositions: PTPosition[];
  lpsharePositions: LpSharePosition[];
  rlvPositions: RLVPosition[];
  activeSeries: PortfolioSeries[];
  settledSeries: PortfolioSeries[];
}

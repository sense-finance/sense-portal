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
  adapterMeta: Pick<AdapterMeta, "deployer" | "number" | "verified">;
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
  autoRollers: AutoRoller[];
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
  autoRoller?: AutoRoller;
}

export interface AutoRoller {
  id: string;
  address: string;
  cooldown: number;
  isOnCooldown: boolean;
  lastSettle: number;
  targetDurationMonths: number;
  pool?: {
    series: {
      maturity: number;
    };
  };
}

type PositionKind = "yt" | "pt" | "lpshare" | "autoroller";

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

export interface RawAutoRollerPosition extends Omit<RawPosition, "series"> {
  kind: "autoroller";
  autoRoller: AutoRoller & { pool: Pool & { series: Series } };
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

export interface AutoRollerPosition extends Position {
  kind: "autoroller";
  autoRoller: Models.AutoRoller;
}

export interface LpSharePosition extends Position {
  kind: "lpshare";
}

export interface Positions {
  ytpositions: YTPosition[];
  ptpositions: PTPosition[];
  lpsharePositions: LpSharePosition[];
  autoRollerPositions: AutoRollerPosition[];
}

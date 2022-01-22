export interface Series {
  id: string;
  target: string;
  zero: string;
  claim: string;
  sponsor: string;
  targetName: string;
  decimals: number;
  underlying: string;
  underlyingName: string;
  adapter: string;
  maturity: number;
  issuanceFee: string;
}

export interface WithPool {
  pool: Pool;
}

export interface Pool {
  poolId: string;
  address: string;
  decimals: number;
  series: Series;
}

export interface Position {
  kind: "claim" | "zero" | "lpshare";
  sellPriceInUnderlying: string;
  purchasePriceInUnderlying: string;
  series: Series & WithPool;
}

export interface ClaimPosition extends Position {
  kind: "claim";
  collected: string;
}

export interface ZeroPosition extends Position {
  kind: "zero";
  redeemed: string;
}

export interface LpSharePosition extends Position {
  kind: "lpshare";
}

export interface Positions {
  claimPositions: ClaimPosition[];
  zeroPositions: ZeroPosition[];
  lpsharePositions: LpSharePosition[];
}

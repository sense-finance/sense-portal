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
  adapterMeta: Pick<AdapterMeta, "deployer" | "number">;
}

export interface AdapterMeta {
  deployer: string;
  number: number;
  verified: boolean;
  issuanceFee: string;
  targetName: string;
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
}

export interface Position {
  kind: "yt" | "pt" | "lpshare";
  sellPriceInUnderlying: string;
  purchasePriceInUnderlying: string;
  series: Series & { pool: Pool };
  hasTransfers: boolean;
  totalAmount: string;
}

export interface YTPosition extends Position {
  kind: "yt";
  collected: string;
}

export interface PTPosition extends Position {
  kind: "pt";
  redeemed: string;
}

export interface LpSharePosition extends Position {
  kind: "lpshare";
}

export interface Positions {
  ytpositions: YTPosition[];
  ptpositions: PTPosition[];
  lpsharePositions: LpSharePosition[];
}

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
  id: string; // address
  deployer: string;
  number: number;
  verified: boolean;
  issuanceFee: string;
  targetName: string;
  stake: string;
  stakeSize: string;
  oracle: string;
  minm: string;
  maxm: string;
  tilt: string;
  level: string;
  mode: number;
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
  lastSettle: number;
}

export interface Position {
  kind: "yt" | "pt" | "lpshare" | "autoroller";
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

export interface AutoRollerPosition extends Position {
  kind: "autoroller";
  autoRoller: AutoRoller;
}

export interface Positions {
  ytpositions: YTPosition[];
  ptpositions: PTPosition[];
  lpsharePositions: LpSharePosition[];
  autoRollerPositions: AutoRollerPosition[];
}

import { ConnectorName } from "@/lib/connectors";
import BigNumber from "bignumber.js";
import { dayjs, Duration } from "@/lib/dayjs";

export type Account = {
  name: ConnectorName;
  address: string;
  type: string;
};

export interface FixedRate {
  series: SeriesWithPool;
  impliedRate: BigNumber;
}

export interface AdapterMeta {
  id: string;
  deployer: string;
  number: number;
  verified: boolean;
  issuanceFee: BigNumber;
  target: string;
  targetName: string;
  mode: AdapterMode;
  stake: string;
  stakeSize: BigNumber;
  stakeSymbol: string;
  oracle: string;
  minm: number;
  maxm: number;
  tilt: BigNumber;
  level: number;
  deprecated: boolean;
  rlvs: RLV[];
}

export enum AdapterMode {
  Monthly,
  Weekly,
}

export type SeriesInitialized = {
  adapter: string;
  maturity: dayjs.Dayjs;
  issuance: dayjs.Dayjs;
  pt: string;
  yt: string;
  sponsor: string;
  target: string;
  underlying: string;
  targetName: string;
  targetBalance?: BigNumber;
  underlyingName: string;
  decimals: number;
  issuanceFee: BigNumber;
  scaleAtMaturity?: BigNumber;
  cap?: BigNumber;
  guarded?: boolean;
  deprecated: boolean;
  adapterMeta: Pick<AdapterMeta, "id" | "target" | "deployer" | "number" | "verified">;
};

export interface Pool {
  poolId: string;
  address: string;
  decimals: number;
  impliedRate: BigNumber;
  targetBalance: BigNumber;
  pTBalance: BigNumber;
  underlyingVolume: BigNumber;
  lpShareTotalSupply: BigNumber;
  initScale: BigNumber;
  ts: BigNumber;
}

export interface RLV {
  id: string;
  address: string;
  cooldown: Duration;
  isOnCooldown: boolean;
  lastSettle: dayjs.Dayjs | null;
  targetDurationMonths: number;
  pool?: { series: { maturity: dayjs.Dayjs } };
}

export interface WithImpliedRate {
  impliedRate: BigNumber;
}

export type SeriesWithPool = SeriesInitialized & {
  pool: Pool;
};

export type Timeseries = [string, number, number | null][]; // [ISO date string, rate, market cap][]

interface BasePosition {
  balance: BigNumber;
  address: string;
  series: SeriesWithPool;
  apy: number | null;
  costBasis: BigNumber;
  // The current worth of BasePosition in underlying
  position: BigNumber;
  // The current price of underlying in USD
  underlyingPriceUSD?: number;
  totalAmount: BigNumber;
  hasTransfers: boolean;
}

export interface PT extends BasePosition {
  kind: "pt";
  impliedApy: BigNumber;
  futurePosition: BigNumber;
  avgProfit: BigNumber;
  purchasePriceInUnderlying: BigNumber;
  sellPriceInUnderlying: BigNumber;
}

export interface ApyDetails {
  apyBase: number;
  apyReward: number;
}

export interface ApyDetails {
  apyBase: number;
  apyReward: number;
  projectedRewards?: ProjectedReward[];
}

export interface YT extends BasePosition {
  kind: "yt";
  impliedApy: BigNumber;
  avgProfit: BigNumber;
  futurePosition: BigNumber | null;
  futureAvgProfit: BigNumber | null;
  accruedYieldInTarget?: BigNumber;
  accruedYieldInUnderlying?: BigNumber;
  purchasePriceInUnderlying: BigNumber;
  sellPriceInUnderlying: BigNumber;
  rewardTokens: RewardToken[] | null;
  projectedRewards: ProjectedReward[] | null;
  apyDetails: ApyDetails | null;
}

export interface LPShare extends BasePosition {
  kind: "lpshare";
  // Relative contribution to Space liquidity
  share: BigNumber;
  poolApy: BigNumber | null;
  poolTvl: BigNumber;
  avgProfit: BigNumber;
}

export interface RLVShare extends BasePosition {
  kind: "rlv";
  rlv: RLV;
  share: BigNumber;
  poolApy: BigNumber | null;
  poolTvl: BigNumber;
  avgProfit: BigNumber;
  invalidScale: boolean;
}

export type PortfolioSeries = Omit<SeriesInitialized, "adapterMeta"> & {
  settler: string;
  reward: BigNumber;
  targetPrice: BigNumber;
  adapterBalance: BigNumber;
  adapterMeta: Pick<
    AdapterMeta,
    "id" | "target" | "deployer" | "number" | "verified" | "stake" | "stakeSize" | "stakeSymbol"
  > & { rlvs: { id: string }[] };
};
export interface Portfolio {
  pt: PT[];
  yt: YT[];
  lpshare: LPShare[];
  rlv: RLVShare[];
  activeSeries: PortfolioSeries[];
  settledSeries: PortfolioSeries[];
}
export type Position = PT | YT | LPShare | RLVShare;
export type Kind = Position["kind"];

export enum SwapKind {
  GIVEN_IN = 0,
  GIVEN_OUT = 1,
}

export type Address = string;

export interface ProjectedReward {
  token: Address;
  symbol: string;
  amount: BigNumber;
}

export interface RewardToken {
  token: Address;
  symbol: string;
  accrued?: BigNumber;
  priceUsd?: BigNumber;
}

export interface Token {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  logoURI: string;
}

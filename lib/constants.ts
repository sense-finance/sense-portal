import { OpUnitType } from "dayjs";
import { daysIntoYear } from "./utils";

export const MAINNET_VERSION = "0.2.2";

export enum SupportedNetworks {
  ETH_MAINNET = "eth-mainnet",
  ETH_KOVAN = "eth-kovan",
  ETH_LOCALHOST = "eth-localhost",
  ETH_OBSIDIAN = "eth-obsidian",
  ETH_OPAL = "eth-opal",
}

export enum ColorModes {
  DEFAULT = "default",
  DARK = "dark",
}

export const DEFAULT_NETWORK = SupportedNetworks.ETH_MAINNET;

export const ETHERSCAN_PREFIXES = {
  [SupportedNetworks.ETH_MAINNET]: "",
  [SupportedNetworks.ETH_KOVAN]: "kovan.",
};

export enum SupportedResolutions {
  HOURLY = "1H",
  HOURLY2 = "2H",
  HOURLY3 = "3H",
  HOURLY4 = "4H",
  DAILY = "1D",
}

export const timeframes: readonly {
  text: "7d" | "1m" | "3m" | "ytd" | "1y";
  resolution: SupportedResolutions;
  lookback: { interval: OpUnitType; period: number };
}[] = [
  { text: "7d", resolution: SupportedResolutions.HOURLY, lookback: { interval: "days", period: 7 } },
  { text: "1m", resolution: SupportedResolutions.HOURLY, lookback: { interval: "months", period: 1 } },
  { text: "3m", resolution: SupportedResolutions.DAILY, lookback: { interval: "months", period: 3 } },
  {
    text: "ytd",
    resolution: SupportedResolutions.DAILY,
    lookback: { interval: "days", period: daysIntoYear(new Date()) },
  },
  { text: "1y", resolution: SupportedResolutions.DAILY, lookback: { interval: "years", period: 1 } },
] as const;

export const FALLBACK_DECIMALS = 18;
export const SENSE_FIXED_PRECISION = 18;

// Ordered by more recent versions first
export const VERSIONING_CONTRACTS = [
  "0xbec49fa140acaa83533fb00a2bb19bddd0290f25",
  "0xB6D6dD95cFcA9FFeA2E7a56b758543343958b49b",
];
// v0.2.1 is the last version that doesn't have the Versioning contract, so default to that
export const DEFAULT_TESTCHAIN_VERSION = "v0.2.1";

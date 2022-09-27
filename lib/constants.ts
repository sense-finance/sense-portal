import { ManipulateType } from "dayjs";
import { daysIntoYear } from "./utils";

export const MAINNET_VERSION = "v1.3.0";
export const GOERLI_VERSION = "v1.4.0";

export enum SupportedNetworks {
  ETH_MAINNET = "eth-mainnet",
  ETH_GOERLI = "eth-goerli",
  ETH_LOCALHOST = "eth-localhost",
  ETH_EMERALD = "eth-emerald",
}

export enum ChainIDs {
  ETH_MAINNET = 1,
  ETH_GOERLI = 5,
  ETH_LOCALHOST = 31337,
  ETH_EMERALD = 500100,
}

export const SUPPORTED_CHAIN_IDS = [
  ChainIDs.ETH_MAINNET,
  ChainIDs.ETH_GOERLI,
  ChainIDs.ETH_LOCALHOST,
  ChainIDs.ETH_EMERALD,
];

export const DEFAULT_NETWORK = SupportedNetworks.ETH_MAINNET;

export const ETHERSCAN_PREFIXES = {
  [SupportedNetworks.ETH_MAINNET]: "",
  [SupportedNetworks.ETH_GOERLI]: "goerli.",
};

export enum SupportedResolutions {
  HOURLY = "1H",
  HOURLY2 = "2H",
  HOURLY3 = "3H",
  HOURLY4 = "4H",
  DAILY = "1D",
}

export const TEST_ADAPTER_ADDRESSES = [
  "0xf3b7ecc8238f5d6ec6c8d31d667ddd1c2a708a8c",
  "0xf61c68a42fe0d7aa22182953b0f4ad5960f1e439",
  "0x76702D538cdA84592eb00f95e1c0fbad3Ee8645A",
];

export const DEPRECATED_ADAPTERS = [
  "0x9f1e828ebca376fdb613aa513308769c83c451bc",
  "0xe917edbbd4abcb9d995ce2126e93a02ca144f3b4",
  "0x7923C555Df05C284916D20Dd6A73e721cd010053",
  "0xEc30fEaC79898aC5FFe055bD128BBbA9584080eC",
  "0x880e5cabb22d24f3e278c4c760e763f239acca95",
].map((addr) => addr.toLowerCase());

export const timeframes: readonly {
  text: "7d" | "1m" | "3m" | "ytd" | "1y";
  resolution: SupportedResolutions;
  lookback: { interval: ManipulateType; period: number };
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

export const TX_SLIPPAGES = [0.5, 1.0, 1.5];
export const DEFAULT_SLIPPAGE = TX_SLIPPAGES[1];

export const FALLBACK_DECIMALS = 18;
export const SENSE_FIXED_PRECISION = 18;

export const VERSIONING_CONTRACT = "0xB6D6dD95cFcA9FFeA2E7a56b758543343958b49b";

export const FIVE_SECONDS_MS = 5 * 1000;
export const TEN_SECONDS_MS = 10 * 1000;
export const THIRTY_SECONDS = 3 * TEN_SECONDS_MS;
export const ONE_MINUTE_MS = 60 * 1000;
export const ONE_HOUR_MS = ONE_MINUTE_MS * 60;
export const ONE_DAY_SECONDS = 24 * 60 * 60;
export const ONE_DAY_MS = ONE_DAY_SECONDS * 1000;
export const ONE_YEAR_DAYS = 365;
export const ONE_YEAR_SECONDS = (ONE_YEAR_DAYS * ONE_DAY_MS) / 1000;
export const TICKER_REFRESH_RATE_MS = 5000;

export const BETA_BANNER_KEY = "BETA_BANNER_v0.4.1";
export const SHOW_FIXED_STEPS_KEY = "sense.show_fixed_steps";
export const SHOW_POOL_STEPS_KEY = "sense.show_pool_steps";
export const SHOW_USECASES_KEY = "sense.show_usecases";

export const DISPLAY_NUMBER_THRESHOLD = 100_000;

export const WETH_ADDR = "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2";
export const SPACE_INIT_SCALE_SLOT_NUMBER = 8;

export const PRICE_IMPACT_LIMIT_PC = 10;

export const SHOW_STETH_OFF_PEG_WARNING = false;

// Amount of slippage allowed when optimizing the target returned by buying YTs.
// Refer to "Slippage and Front Running" here:
// https://github.com/sense-finance/sense-v1/pull/236
export const BUY_YT_SLIPAGGE_CUSHION = 10;

export const SENSE_DISCORD_SUPPORT_CHANNEL =
  "https://discord.com/channels/790088877381517322/889928720989691905";
export const MATURITY_FORMAT = "MMM Do, YYYY";

// NOTE: This is an assumption and does not accurately account for pools with 0 fees
export const POOL_FEE_PCT = 0.05;

export const TOS_MESSAGE = `Please sign this message to log in.
This won't cost you any ETH!

By signing, you accept Sense Finance's Terms of 
Service, which you can find here: 
https://sense.finance/tos

If you're connecting a hardware wallet, you'll need
to sign the message on your device too.
`;

export const DEFI_LLAMA_APY_OVERVIEW_ENDPOINT = `https://yields.llama.fi/pools`;
export const DEFI_LLAMA_HISTORICAL_APY_ENDPOINT = (poolKey: string): string =>
  `https://yields.llama.fi/chart/${poolKey}`;

export const DEFI_LLAMA_MORPHO_POOL_KEY = `1e6a12f5-687c-4ce6-8416-af38f17954ea`;
export const DEFI_LLAMA_MORPHO_APY_ENDPOINT = DEFI_LLAMA_HISTORICAL_APY_ENDPOINT(DEFI_LLAMA_MORPHO_POOL_KEY);

export const MORPHO_REWARDS_API = `https://api.morpho.xyz/rewards`;

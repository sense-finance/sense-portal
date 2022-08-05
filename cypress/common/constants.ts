export const ACCOUNTS = { JEFF: 0, ALICE: 1, BOB: 2, LP_KYLE: 3 };
export const SENSE_ADMIN = "0xDd76360C26Eaf63AFCF3a8d2c0121F13AE864D57";

// Mainnet block to fork from
// NOTE: this should be updated periodically as we deploy new contracts
export const INIT_BLOCK = 15281000;

// The following constants are relevant given the current INIT_BLOCK,
// don't change that without re-checking and expect good things.
export const ACTIVE_SERIES = {
  TARGET_NAME: "wstETH",
  ADAPTER_ADDRESS: "0x880e5cabb22d24f3e278c4c760e763f239acca95",
  MATURITY: 1669852800, // Fri, 01 Aug 2022
  YT: "0x15d75eb5e7e6bd5565a213ec8ef65a1992d932df",
  PT: "0x55ed0f07678b7ce1dda43ef3f719fd0819a2ac2a",
};
export const MATURED_PT_HOLDER = "0x70b20209c83ec8d01e3c7f2ec77bde7c40cdf2f6";

export const WHALE_BY_TOKEN = {
  stETH: "0x41318419CFa25396b47A94896FfA2C77c6434040",
};

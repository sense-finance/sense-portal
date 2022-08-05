export const ACCOUNTS = { JEFF: 0, ALICE: 1, BOB: 2, LP_KYLE: 3 };
export const SENSE_ADMIN = "0xDd76360C26Eaf63AFCF3a8d2c0121F13AE864D57";

// Mainnet block to fork from
// NOTE: this should be updated periodically as we deploy new contracts
export const INIT_BLOCK = 15282000;

// The following constants are relevant given the current INIT_BLOCK,
// don't change that without re-checking and expect good things.
export const ACTIVE_SERIES = {
  TARGET_NAME: "wstETH",
  TARGET_ADDRESS: "0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0",
  UNDERLYING_ADDRESS: "0xae7ab96520de3a18e5e111b5eaab095312d7fe84",
  ADAPTER_ADDRESS: "0x6fC4843aac4786b4420e954a2271BE16f225a482",
  MATURITY: 1669852800, // Fri, 01 Aug 2022
  YT: "0x8ede614632d64e13ff10b5f265d6d3e264f915f6",
  PT: "0x161406b993c4200f8089918840d9055368e0c675",
};
export const MATURED_PT_HOLDER = "0x70b20209c83ec8d01e3c7f2ec77bde7c40cdf2f6";

export const WHALE_BY_TOKEN = {
  stETH: "0x41318419CFa25396b47A94896FfA2C77c6434040",
};

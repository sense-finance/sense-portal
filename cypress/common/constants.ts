export const ACCOUNTS = { JEFF: 0, ALICE: 1, BOB: 2, LP_KYLE: 3 };
export const SENSE_ADMIN = "0xDd76360C26Eaf63AFCF3a8d2c0121F13AE864D57";

// Mainnet block to fork from.
// NOTE: this should be updated periodically as we deploy new contracts.
export const INIT_BLOCK = 15925001; // Nov-08-2022 11:25:47 AM +UTC

// The following constants are relevant given the current INIT_BLOCK,
// don't change that without re-checking and expect good things.
export const ACTIVE_SERIES = {
  TARGET_NAME: "wstETH",
  TARGET_ADDRESS: "0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0",
  UNDERLYING_ADDRESS: "0xae7ab96520de3a18e5e111b5eaab095312d7fe84",
  ADAPTER_ADDRESS: "0x6fc4843aac4786b4420e954a2271be16f225a482",
  MATURITY_SECONDS: 1669852800, // Wed, 01 Dec 2022
  YT: "0x766e2877946a807362e70e95527f7302ee6d73c0",
  PT: "0x7e6c956e8cdb4c71a93d12fa6641a31b27ab3588",
};

// Should have PTs approved for spending by the periphery.
export const MATURED_PT_HOLDER = "0xf8f6b70a36f4398f0853a311dc6699aba8333cc1";

export const WHALE_BY_TOKEN = {
  // stETH
  "0xae7ab96520de3a18e5e111b5eaab095312d7fe84": "0x41318419CFa25396b47A94896FfA2C77c6434040",
  // DAI
  "0x6b175474e89094c44da98b954eedeac495271d0f": "0x2feb1512183545f48f6b9c5b4ebfcaf49cfca6f3",
};

export const ETH_WHALE = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";

export const SPACE_FACTORY_1_5_0 = "0xB247AA546d2F54aFD7EbB5fAa07B6C58827CE236";

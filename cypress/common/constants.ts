export const ACCOUNTS = { JEFF: 0, ALICE: 1, BOB: 2, LP_KYLE: 3 };
export const SENSE_ADMIN = "0xDd76360C26Eaf63AFCF3a8d2c0121F13AE864D57";
// Public create3 util, see: https://github.com/ZeframLou/create3-factory/tree/main
export const CREATE3_FACTORY_ADDRESS = "0x9fBB3DF7C40Da2e5A0dE984fFE2CCB7C47cd0ABf";
export const CREATE3_FACTORY_INTERFACE = [
  "function deploy(bytes32 salt, bytes memory creationCode) returns (address)",
];

// Mainnet block to fork from.
// NOTE: this should be updated periodically as we deploy new contracts.
export const INIT_BLOCK = 17135670; // Mar-10-2023 10:13:35 AM +UTC

// The following constants are relevant given the current INIT_BLOCK,
// don't change that without re-checking and expect good things.
export const ACTIVE_SERIES = {
  TARGET_NAME: "wstETH",
  UNDERLYING_NAME: "stETH",
  TARGET_ADDRESS: "0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0",
  UNDERLYING_NAME: "stETH",
  UNDERLYING_ADDRESS: "0xae7ab96520de3a18e5e111b5eaab095312d7fe84",
  ADAPTER_ADDRESS: "0x6fc4843aac4786b4420e954a2271be16f225a482",
  MATURITY_SECONDS: 1811808000, // Thu, 01 Jun 2027
  YT: "0xc8cb047ef6c072dd6e384b4d71655ec667667874",
  PT: "0xb4d279e3529ebbc78d48006eaca4440854997d10",
};

// Should have PTs approved for spending by the periphery.
export const MATURED_PT_HOLDER = "0xf8f6b70a36f4398f0853a311dc6699aba8333cc1";

export const ETH_WHALE = "0x00000000219ab540356cbb839cbe05303d7705fa";

export const SPACE_FACTORY_1_5_0 = "0xB247AA546d2F54aFD7EbB5fAa07B6C58827CE236";
export const ZERO_EX_EXCHANGE_PROXY = "0xDef1C0ded9bec7F1a1670819833240f027b25EfF";
export const PERMIT2 = "0x000000000022D473030F116dDEE9F6B43aC78BA3"; // Uni official permit 2 contract

export const OWNABLE_ERC4626_FACTORY = "0x60cD94a921C651723AFcbA8030951F2EB3Ca572a";
export const CFACTORY = "0x3Aee253FB4B21aD4f42c05414E05Aa04238Df372";
export const OWNABLE_WSTETH_ADAPTER = "0x66e1ad7cda66a0b291aec63f3dbd8cb9eaf76680";
export const VERY_HIGH_BLOCK = 1e20;

export const CDAI = "0x5d3a536E4D6DbD6114cc1Ead35777bAB948E3643";
export const CDAI_DECIMALS = 8;
export const USDC = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
export const USDC_DECIMALS = 6;

export const WHALE_BY_TOKEN = {
  // stETH
  "0xae7ab96520de3a18e5e111b5eaab095312d7fe84": "0x41318419CFa25396b47A94896FfA2C77c6434040",
  // wstETH
  "0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0": "0x188C30E9A6527F5F0c3f7fe59B72ac7253C62F28",
  // Should have wstETH PTs June 1st, 2027
  "0xB4d279e3529ebbC78D48006Eaca4440854997d10": "0xB2D2cf8BBD7d894e4A43Ed749fB15AB0241a4D44",
  // Should have wstETH YTs June 1st, 2027
  "0xc8cb047ef6c072dd6e384b4d71655ec667667874": "0xB2D2cf8BBD7d894e4A43Ed749fB15AB0241a4D44",
  [USDC]: "0xAe2D4617c862309A3d75A0fFB358c7a5009c673F",
};

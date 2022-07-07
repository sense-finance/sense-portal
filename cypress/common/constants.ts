export const ACCOUNTS = { JEFF: 0, ALICE: 1, BOB: 2, LP_KYLE: 3 };
export const SENSE_ADMIN = "0xDd76360C26Eaf63AFCF3a8d2c0121F13AE864D57";

// Mainnet block to fork from
// NOTE: this should be updated periodically as we deploy new contracts
export const INIT_BLOCK = 15093352;

// The following constants are relevant given the current INIT_BLOCK,
// don't change that without re-checking and expect good things.
export const ACTIVE_SERIES = {
  TARGET_NAME: "wstETH",
  ADAPTER_ADDRESS: "0x36c744dd2916e9e04173bee9d93d554f955a999d",
  MATURITY: 1656633600, // Fri, 01 Jul 2022
  YT: "0x7ecE94fD7F997800F7bfE2D53B9D0AABcE05d10b",
  PT: "0xc1Fd90b0C31CF4BF16C04Ed8c6A05105EFc7c989",
};
export const MATURED_PT_HOLDER = "0x70b20209c83ec8d01e3c7f2ec77bde7c40cdf2f6";

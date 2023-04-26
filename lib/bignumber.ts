import { ethers } from "ethers";
import BigNumber from "bignumber.js";

// This is needed to make BigNumber's toString method not return
// exponential notation, which ethers.BigNumber can't parse.
BigNumber.config({ EXPONENTIAL_AT: 1_000_000 });

// Converts `value` ethers.BigNumber to a BigNumber, optionally dividing by
// 10 ^ `decimals` to produce a floating point representation of a fixed-point
// integer `value`.
export const ethersToBn = (
  value: ethers.BigNumber,
  decimals: BigNumber | ethers.BigNumber | number = 0
): BigNumber => {
  const base = ethers.BigNumber.from(10).pow(decimals.toString());
  const bn = new BigNumber(value.toString());
  return bn.dividedBy(new BigNumber(base.toString()));
};

// Converts `value` BigNumber to ethers.BigNumber, optionally multiplying it by
// 10 ^ `decimals` to produce a fixed-point interger representation of `value`.
export const bnToEthers = (value: BigNumber, decimals: number | BigNumber = 0): ethers.BigNumber => {
  const dec = BigNumber.isBigNumber(decimals) ? decimals : new BigNumber(decimals);
  const base = new BigNumber(10).pow(dec);
  const val = value.multipliedBy(base).decimalPlaces(0);
  return ethers.BigNumber.from(val.toString());
};

export function bnWithDecimals(value: string, decimals: number | BigNumber = 0): BigNumber {
  const dec = BigNumber.isBigNumber(decimals) ? decimals : new BigNumber(decimals);
  const base = new BigNumber(10).pow(dec);
  return new BigNumber(value).multipliedBy(base).decimalPlaces(0);
}

export function sum(arr: BigNumber[]): BigNumber {
  return arr.reduce((acc, val) => acc.plus(val), new BigNumber(0));
}
export function percentageDiff(start: BigNumber, end: BigNumber): BigNumber {
  return end.div(start).minus(1).abs().times(100);
}

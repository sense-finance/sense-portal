import invariant from "tiny-invariant";
import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import {
  SupportedNetworks,
  DISPLAY_NUMBER_THRESHOLD,
  ETHERSCAN_PREFIXES,
  ONE_HOUR_MS,
} from "@/lib/constants";
import { tickerMeta, TickerMetadata } from "@/lib/meta/ticker";
import { dayjs } from "@/lib/dayjs";
import { Address, Kind, SeriesInitialized } from "@/types/models";
import { getAddress } from "ethers/lib/utils";

export function formatAddress(address: string): string {
  return address.slice(0, 7) + "..." + address.slice(-4);
}

export function getEtherscanLink(
  network: SupportedNetworks,
  data: string,
  type: "transaction" | "address"
): string {
  const prefix = `https://${
    ETHERSCAN_PREFIXES[network] || ETHERSCAN_PREFIXES[SupportedNetworks.ETH_MAINNET]
  }etherscan.io`;

  switch (type) {
    case "transaction":
      return `${prefix}/tx/${data}`;
    case "address":
    default:
      return `${prefix}/address/${data}`;
  }
}

export function daysIntoYear(date: Date): number {
  return (
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) /
    24 /
    60 /
    60 /
    1000
  );
}

/**
 * Converts an array of objects into a CSV that it exports to the client.
 *
 * @param arr - An array of objects with identical keys
 * @param name - The name for the export (if e.g. `data` is passed in, the downloaded file will be `data.csv`)
 */
export function exportAsCsv<T>(arr: T[], _name: string): void {
  invariant(typeof window !== "undefined", "exportCsv can only be run client-side");

  const csvString = [Object.keys(arr[0])]
    .concat(arr as any)
    .map((it) => Object.values(it).toString())
    .join("\n");

  const name = `${_name}.csv`;
  const blob = new Blob([csvString], { type: "text/csv" });
  if (window.navigator.msSaveOrOpenBlob) {
    window.navigator.msSaveOrOpenBlob(blob, name);
  } else {
    const a = document.createElement("a");
    document.body.appendChild(a);
    const url = window.URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => {
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    }, 0);
  }
}

export function exportAsJson(jsonData: unknown, _name: string): void {
  const dataStr = JSON.stringify(jsonData);
  const dataUri = "data:application/json;charset=utf-8," + encodeURIComponent(dataStr);

  const name = `${_name}.json`;
  const linkElement = document.createElement("a");
  linkElement.setAttribute("href", dataUri);
  linkElement.setAttribute("download", name);
  linkElement.click();
}

/**
 * Given a resolution string, return the number of minutes in the specified resolution.
 * @param resolution - The resolution to parse
 * @return The number of minutes in the specified resolution
 */
export function resolutionToMins(resolution: string): number {
  const unit = resolution[resolution.length - 1];
  let multiplier = 1;

  switch (unit) {
    case "M":
      multiplier = 60 * 24 * 30; // For now this shouldn't even happen!
      break;
    case "h":
    case "H":
      multiplier = 60;
      break;
    case "D":
      multiplier = 60 * 24;
      break;
    case "W":
      multiplier = 60 * 24 * 7;
      break;
  }

  let base = parseInt(resolution);
  if (isNaN(base)) base = 1;
  return base * multiplier;
}

/**
 * Given two times, returning a formatted string representing the time remaining
 * until timeFrom reaches timeTo.
 *
 * @param timeFrom
 * @param timeTo
 * @return A string with the format [month]M [days]D [hours]H. If time remaining is less than
 * one hour, then return the time remaining in minutes.
 */
export function timeTil(timeFrom: dayjs.Dayjs, timeTo: dayjs.Dayjs): string {
  if (timeTo.diff(timeFrom) < ONE_HOUR_MS) {
    const minDiff = timeTo.diff(timeFrom, "m");
    return `${minDiff} min${minDiff === 1 ? "" : "s"} ago`;
  } else {
    let remaining = timeFrom;
    const mDiff = timeTo.diff(remaining, "M");
    const mStr = mDiff > 0 ? `${mDiff}M ` : "";

    remaining = remaining.add(mDiff, "month");

    const dDiff = timeTo.diff(remaining, "d");
    const dStr = dDiff > 0 ? `${dDiff}D ` : "";

    remaining = remaining.add(dDiff, "day");

    const hDiff = timeTo.diff(remaining, "h");
    const hStr = hDiff > 0 ? `${hDiff}H ` : "";

    remaining = remaining.add(hDiff, "hour");
    return `${mStr}${dStr}${hStr}`;
  }
}

/**
 * Given a date, generates the dates of all Mondays after the supplied param, `after`.
 * This function is useful for calculating valid weekly series maturities.
 *
 * @param after
 * @returns A list of dayjs.Dayjs of all Mondays after `after`
 */
export function getMondaysInMonthAfter(after: dayjs.Dayjs): dayjs.Dayjs[] {
  const mondays: dayjs.Dayjs[] = [];
  const currentMonth = after.month();
  let nextMonday = after.day(8);
  while (nextMonday.month() === currentMonth) {
    mondays.push(nextMonday);
    nextMonday = nextMonday.day(8);
  }
  return mondays;
}

/**
 * Given lower and upper bounds, return a random number within the interval.
 * @param min - The inclusive lower bound.
 * @param max - The exclusive upper bound.
 * @return A random integer in the interval [min, max).
 */
export function random(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min)) + min;
}

/**
 * Given a start, an end and a step, return a sequence of numbers from start
 * to end, that differ in step at a time.
 * @param start - The inclusive lower bound of the range.
 * @param end - The exclusive upper bound of the range.
 * @param step - The distance between each number in the range.
 * @return A range from `start` to `end` with a step of `step`.
 */
export function range(start: number, end?: number, step = 1): number[] {
  const output: number[] = [];

  if (typeof end === "undefined") {
    end = start;
    start = 0;
  }

  for (let i = start; i < end; i += step) {
    output.push(i);
  }

  return output;
}

export function getTickerMetadata(ticker: string): TickerMetadata | undefined {
  for (const meta of tickerMeta) {
    const { exp } = meta;
    if (exp.test(ticker)) {
      return meta;
    }
  }
}

export function getTargetUnderlying(target: string): string | undefined {
  for (const { exp } of tickerMeta) {
    const match = exp.exec(target);
    if (match && match.length > 0) {
      return match[1];
    }
  }
}

export function moneyStr(value?: number | bigint, decimals = 2): string {
  return Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
  }).format(value ?? 0);
}

/**
 * Abbreviate large numbers with k formating (44,000 -> 44.000k, 1,233,000 -> 1.233M)
 * @param num - The number to be formatted.
 * @return A string representation of the abbreviated number.
 */
export function bigNumberKFormat(num: BigNumber): string {
  const units = ["k", "m", "b", "t", "p", "e", "z", "y"];
  let typeIndex = Math.floor(num.div(10).toFixed(0).length / 3) - 1;
  typeIndex = typeIndex >= units.length ? 7 : typeIndex; // if the number out of range
  const noUnit = typeIndex < 0; // if the number is smaller than 1,000
  const value = noUnit ? num : num.div(Math.pow(1000, typeIndex + 1));
  invariant(value, "bigNumberKFormat value undefined");
  return `${new Intl.NumberFormat().format(value.toNumber())}${noUnit ? "" : units[typeIndex]}`;
}

/**
 * Given a number, if it is above `DISPLAY_NUMBER_THRESHOLD`, then return
 * an appropriately formatted string in the form `> THRESHOLD`. Else,
 * return the number as a string.
 * @param num - The number to be formatted.
 * @return A string representation of the abbreviated number.
 */
export function formatExtremeNumber(num: BigNumber): string {
  return num.lt(DISPLAY_NUMBER_THRESHOLD)
    ? num.toFormat(2)
    : `>${bigNumberKFormat(new BigNumber(DISPLAY_NUMBER_THRESHOLD))}`;
}

export function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Used when a type demands a function as an argument, such as @reach/menu-button's
// MenuItem's onSelect prop.
/* eslint-disable  @typescript-eslint/no-empty-function */
export function doNothing(): void {}

export function isNotNullable<TValue>(p: TValue | undefined | null): p is TValue {
  return p !== undefined && p !== null;
}

/**
 * Shows small negative numbers as 0 when they are smaller than 1 * 10^-dp.
 * smallValueFormat(-0.0001, 3) -> 0.000
 * @param v - The number to be formatted
 * @param dp - The number of decimal places to crop to
 * @return A string representing the formatted number.
 **/
// So we take the absolute value so it shows up as 0.00% instead.
export function smallValueFormat(v: BigNumber, dp: number): string {
  return v.isNegative() && v.gt(new BigNumber(1).div(10 ** dp).negated())
    ? v.abs().toFormat(dp)
    : v.toFormat(3);
}

let sigToNameCache: { [hash: string]: string } = {};
function populateSigCache(periphery: ethers.Contract) {
  sigToNameCache = Object.values(periphery.interface.functions).reduce<{ [hash: string]: string }>(
    (acc, f: { name: string }) => {
      acc[periphery.interface.getSighash(f.name)] = f.name;
      return acc;
    },
    {}
  );
}

export function peripherySigToName(periphery: ethers.Contract, sig: string): string {
  if (Object.keys(sigToNameCache).length === 0) populateSigCache(periphery);
  const funcName = sigToNameCache[sig];
  switch (funcName) {
    case "addLiquidityFromUnderlying":
    case "addLiquidityFromTarget":
      return "Add Liquidity";
    case "removeLiquidityAndUnwrapTarget":
    case "removeLiquidity":
      return "Remove Liquidity";
    default: {
      const name = funcName.charAt(0).toUpperCase() + funcName.slice(1);
      return name.replace(/([0-9A-Z])/g, " $&");
    }
  }
}

export function tickerToTarget(ticker: string): string {
  if (ticker === "stETH") {
    return "wstETH";
  } else {
    return ticker;
  }
}

export function targetToTicker(target: string): string {
  if (target === "wstETH") {
    return "stETH";
  } else {
    return target;
  }
}

export function formatTargetSymbol(symbol: string): string {
  if (symbol === "BB_wstETH4626") {
    return "Junior_wstETH";
  } else if (symbol === "ag-wrapper-sanFRAX_EUR") {
    return "sanFRAX_EUR";
  } else if (symbol === "idleUSDCJunior4626") {
    return "idleUSDCJunior";
  } else if (symbol === "w-aurawstETH-rETH-sfrxETH-BPT-vault") {
    return "aura-wstETH-rETH-sfrxETH";
  } else {
    return symbol;
  }
}

// Possible morpho target token (vaults) names are:
// * Morpho-Aave -> `ma` prefix
// * Morpho-Compound -> `mc` prefix
// Taken from: https://github.com/morpho-dao/morpho-tokenized-vaults/blob/3547d58f87eca4ef9cd3b808e707c3bfc06819a4/README.md
const morphoRegExp = /^m[ac][A-Z]+$/;

/**
 * Returns true if the token name represents a morpho token
 * @param tokenName - the `name` property on the token to check
 **/
export function isMorphoToken(tokenName: string): boolean {
  return morphoRegExp.test(tokenName);
}

function getMessageByKind(kind: Kind | "series"): (name: string, date: string) => string {
  return (name: string, date: string) => {
    switch (kind) {
      case "pt":
        return `Sense sP-${name}-${date} Matures`;
      case "yt":
        return `Sense sY-${name}-${date} Matures`;
      case "lpshare":
        return `Sense ${name} LP position ${date} Matures`;
      case "rlv":
        return `Sense ${name} RLV position ${date} Matures`;
      case "series":
        return `Sense ${name} Series Matures`;
    }
  };
}

export function createCalendarLink(kind: Kind | "series", targetName: string, maturity: dayjs.Dayjs): string {
  const msg = getMessageByKind(kind);
  const title = msg(targetName, maturity.format("YYYY-MM-DD")).replace(" ", "+");
  const startDate = maturity.utc().format("YYYYMMDDTHHmmSSZ");
  const endDate = maturity.utc().add(1, "hour").format("YYYYMMDDTHHmmSSZ");
  return `https://www.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startDate}/${endDate}`;
}

export function sortMaturity(
  rowA: { values: any },
  rowB: { values: any },
  columnId: string | number
): number {
  return rowA.values[columnId].unix() - rowB.values[columnId].unix();
}

export function sortBN(rowA: any, rowB: any, columnId: string | number): -1 | 1 {
  const valA = rowA.values[columnId];
  const valB = rowB.values[columnId];
  if (!valA) return -1;
  if (!valB) return 1;
  return valA.isGreaterThan(valB) ? 1 : -1;
}

export function getSeriesId(series: SeriesInitialized): string {
  return `${series?.adapter}-${series?.maturity.unix()}`;
}

export function isTokenFromSeries(
  tokenAddress: Address,
  seriesTokens: { target: Address; underlying: Address }
): boolean {
  return [seriesTokens.target, seriesTokens.underlying].map(getAddress).includes(getAddress(tokenAddress));
}

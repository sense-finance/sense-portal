import { stringifyUrl } from "query-string";
import { dayjs } from "@/lib/dayjs";
import { Rate, Timeseries } from "@/types/models";
import { SupportedNetworks, SupportedResolutions } from "@/lib/constants";
import { targetToTicker } from "@/lib/utils";
import { Signer } from "ethers";
import { getNetwork } from "../network";

async function fetchJson(url: RequestInfo, init?: RequestInit): Promise<any> {
  const response = await fetch(url, init);
  const json = await response.json();
  if (!response.ok || json.error)
    throw new Error(`${response.statusText}: ${json.error?.message || JSON.stringify(json)}`);
  return json;
}

export async function hasSignedToS(account: string): Promise<boolean> {
  return fetchJson(`/api/v0.1/auth/sign?account=${account}`).then((body) => body.signed);
}

export async function submitToSSignature(account: string, signature: string) {
  return fetch(`/api/v0.1/auth/sign`, { method: "post", body: JSON.stringify({ signature, account }) });
}

export async function getLatestRate(ticker: string): Promise<Rate> {
  return fetchJson(`/api/v0.1/rates/${targetToTicker(ticker)}/latest`);
}

export async function getLatestRates(
  tickers: string[]
): Promise<{ [ticker: string]: { price: number; earn: number } }> {
  if (tickers.length === 0) return {};
  const uniqueT = [...new Set(tickers.map((t) => targetToTicker(t)))];
  return fetchJson(`/api/v0.1/rates/latest?${uniqueT.map((t) => `tickers=${t}`).join("&")}`);
}

export async function getLatestPrices(tokenAddresses: string[]): Promise<{ [ticker: string]: number }> {
  if (tokenAddresses.length === 0) return {};
  const uniqueT = [...new Set(tokenAddresses)];
  return fetchJson(`/api/v0.1/prices/latest?${uniqueT.map((t) => `tokenAddresses=${t}`).join("&")}`);
}

export async function getTimeseries(
  ticker: string,
  from: dayjs.Dayjs,
  to: dayjs.Dayjs,
  resolution: SupportedResolutions
): Promise<Timeseries> {
  return fetchJson(
    stringifyUrl({
      url: `/api/v0.1/rates/${ticker}/series`,
      query: {
        from: from.toISOString(),
        to: to.toISOString(),
        resolution,
      },
    })
  );
}

import { stringifyUrl } from "query-string";
import { dayjs } from "@/lib/dayjs";
import { Timeseries } from "@/types/models";
import { SupportedResolutions } from "@/lib/constants";
import { fetchJson } from ".";

export async function hasSignedToS(account: string): Promise<boolean> {
  return fetchJson(`/api/v0.1/auth/sign?account=${account}`).then((body) => body.signed);
}

export async function submitToSSignature(account: string, signature: string) {
  return fetch(`/api/v0.1/auth/sign`, { method: "post", body: JSON.stringify({ signature, account }) });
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

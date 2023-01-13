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

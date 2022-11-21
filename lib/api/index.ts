export * as chainApi from "./chain";
export * as backendApi from "./backend";
export * as graphApi from "./graph";
export * as yieldApi from "./yield";

export async function fetchJson(url: RequestInfo, init?: RequestInit): Promise<any> {
  const response = await fetch(url, init);
  const json = await response.json();
  if (!response.ok || json.error)
    throw new Error(`${response.statusText}: ${json.error?.message || JSON.stringify(json)}`);
  return json;
}

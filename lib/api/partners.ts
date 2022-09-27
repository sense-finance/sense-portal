import { fetchJson } from ".";
import { MORPHO_REWARDS_API } from "../constants";

export function getMorphoRewards(address: string): Promise<any> {
  return fetchJson(`${MORPHO_REWARDS_API}/${address}`);
}

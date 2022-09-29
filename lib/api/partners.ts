import { fetchJson } from ".";
import { MORPHO_REWARDS_API } from "../constants";

interface MorphoData {
  currentEpochProjectedRewards: number;
  currentEpoch: {
    epoch: {
      initialTimestamp: number;
      finalTimestamp: number;
    };
  };
}

export function getMorphoRewards(address: string): Promise<MorphoData> {
  return fetchJson(`${MORPHO_REWARDS_API}/${address}`);
}

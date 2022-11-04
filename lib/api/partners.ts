import { fetchJson } from ".";

const MORPHO_REWARDS_API = `https://api.morpho.xyz/rewards`;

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

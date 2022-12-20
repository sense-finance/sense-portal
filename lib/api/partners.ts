import { fetchJson } from ".";

const MORPHO_REWARDS_API = `https://api.morpho.xyz/rewards`;

interface MorphoData {
  currentEpochProjectedRewards: string;
  currentEpoch: {
    epoch: {
      initialTimestamp: string;
      finalTimestamp: string;
      totalEmission: string;
    };
  };
}

export function getMorphoRewards(address: string): Promise<MorphoData> {
  return fetchJson(`${MORPHO_REWARDS_API}/${address}`);
}

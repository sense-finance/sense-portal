import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import globalLog from "@/lib/logger";
import { getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { ethersToBn } from "@/lib/bignumber";
import { dayjs } from "@/lib/dayjs";
import { getNetwork, getProvider } from "@/lib/network";
import { ONE_YEAR_SECONDS, BASE_PRECISION } from "@/lib/constants";
import { yieldApi } from "@/lib/api";

import { Series } from "../graph";
import { getMorphoRewards } from "../partners";
import { RewardToken, ProjectedReward, Address } from "@/types/models";

const log = globalLog.getLogger("rewards.ts");

// Returns the projected MORPHO rewards for a given balance of
// YTs held over a year. This computation is based on the data from
// the morpho rewards API.
export async function getProjectedMorphoRewards(ytAmount: BigNumber, series: Series): Promise<BigNumber> {
  const tokenBuilder = await getContractBuilder("Token");

  const [_adapterTargetBalance, _targetTotalSupply, _ytTotalSupply, morphoData] = await Promise.all([
    tokenBuilder(series.target).balanceOf(series.adapter),
    tokenBuilder(series.target).totalSupply(),
    tokenBuilder(series.yt).totalSupply(),
    getMorphoRewards(series.adapter),
  ]);

  const ytTotalSupply = ethersToBn(_ytTotalSupply, series.decimals);
  const adapterTargetBalance = ethersToBn(_adapterTargetBalance, series.decimals);
  const targetTotalSupply = ethersToBn(_targetTotalSupply, series.decimals);

  const timeDelta = dayjs
    .unix(Number(morphoData.currentEpoch.epoch.finalTimestamp))
    .diff(dayjs.unix(Number(morphoData.currentEpoch.epoch.initialTimestamp)), "seconds");
  const rewardsPerEpoch = new BigNumber(morphoData.currentEpoch.epoch.totalEmission);
  const rewardsPerYear = rewardsPerEpoch.div(timeDelta).times(ONE_YEAR_SECONDS);

  // YTs accrue all of the target's rewards
  const shareOfRewardsOfUser = ytAmount.div(ytTotalSupply);
  const shareOfTargetOfAdapter = adapterTargetBalance.div(targetTotalSupply);

  const projectedAdapterRewards = rewardsPerYear.times(shareOfTargetOfAdapter);
  return projectedAdapterRewards.times(shareOfRewardsOfUser);
}

const rewardsProjecterByToken = {
  MORPHO: async (user: Address, series: Series) => {
    const tokenBuilder = await getContractBuilder("Token");
    const _ytBalance = await tokenBuilder(series.yt).balanceOf(user);
    const ytBalance = ethersToBn(_ytBalance, series.decimals);
    return getProjectedMorphoRewards(ytBalance, series);
  },
};

export async function getProjectedRewards(
  rewardTokens: RewardTokenInfo[],
  user: Address,
  series: Series
): Promise<ProjectedReward[]> {
  const projectedRewards = await Promise.all(
    rewardTokens.map(async (token) => {
      const projecter = rewardsProjecterByToken[token.symbol.toUpperCase()];
      if (!projecter) log.warn(`Found no projecter for token ${token.symbol}.`);

      const projected = projecter ? await projecter(user, series) : new BigNumber(0);

      return {
        ...token,
        amount: projected,
      };
    })
  );

  // For now we only support projecting rewards for MORPHO.
  return projectedRewards.filter((reward) =>
    Object.keys(rewardsProjecterByToken).includes(reward.symbol.toUpperCase())
  );
}

const DISTRIBUTION_URL =
  "https://raw.githubusercontent.com/sense-finance/morpho-sense-rewards/main/proof.json";

interface UserData {
  amount: string;
  proof: string[];
}

interface Distribution {
  epoch: string;
  proofs: {
    [userAddress: string]: UserData;
  };
}

// Returns the accrued MORPHO rewards for a given user. This distribution
// is based on our off-chain calculation of the rewards.
export async function getAccruedMorpho(
  userAddress: string
): Promise<{ epoch: string; accrued: BigNumber; proof: string[] }> {
  const distribution: Distribution = await fetch(DISTRIBUTION_URL).then((res) => res.json());
  const userData: UserData | undefined = distribution.proofs[userAddress.toLowerCase()];

  return {
    epoch: distribution.epoch,
    // It is fine to return 0 here since not having a distribution for this user means
    // he accrued 0 MORPHO.
    accrued: new BigNumber(userData?.amount ?? 0).div(new BigNumber(10).pow(BASE_PRECISION)),
    proof: userData?.proof,
  };
}

const CROP_ABI = [
  "function rewarded(address) external view returns (uint256)",
  "function reward() external view returns (address)",
];

async function getAccruedFromCrop(user: Address, cropAdapterAddress: Address): Promise<BigNumber> {
  const adapter = new ethers.Contract(cropAdapterAddress, CROP_ABI, getProvider(getNetwork()));
  const rewardTokenAddress = await adapter.reward();
  const rewardTokenContract = await getContractByAddressAndAbi(rewardTokenAddress, "Token");

  const [rewardTokenDecimals, accrued] = await Promise.all([
    rewardTokenContract.decimals(),
    adapter.rewarded(user),
  ]);

  return ethersToBn(accrued, rewardTokenDecimals);
}

const rewardsFetcherByToken = {
  COMP: getAccruedFromCrop,
  MORPHO: (...args: [Address, Series]) => getAccruedMorpho(args[0]).then((res) => res.accrued),
};

type RewardTokenInfo = Pick<RewardToken, "token" | "symbol">;

export async function getAccruedRewards(
  rewardTokens: RewardTokenInfo[],
  user: Address,
  series: Series
): Promise<RewardToken[]> {
  const rewardTokenPrices = await yieldApi.getLatestPrices(rewardTokens.map((t) => t.symbol));
  const rewardTokensWithAccruedAmount = await Promise.all(
    rewardTokens.map(async (token) => {
      const fetcher = rewardsFetcherByToken[token.symbol.toUpperCase()];
      if (!fetcher) log.warn(`Found no fetcher for token ${token.symbol}.`);

      const accrued = fetcher ? await fetcher(user, series.adapter) : new BigNumber(0);
      const priceUsd = new BigNumber(rewardTokenPrices[token.symbol] ?? 0);

      return {
        ...token,
        accrued,
        priceUsd,
      };
    })
  );

  return rewardTokensWithAccruedAmount;
}

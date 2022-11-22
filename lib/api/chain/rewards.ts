import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import globalLog from "@/lib/logger";
import { getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { ethersToBn } from "@/lib/bignumber";
import { dayjs } from "@/lib/dayjs";
import { getNetwork, getProvider } from "@/lib/network";
import { ONE_YEAR_SECONDS, BASE_PRECISION } from "@/lib/constants";
import { yieldApi } from "@/lib/api";

import { chainApi } from "..";
import { Series } from "../graph";
import { getMorphoRewards } from "../partners";

const log = globalLog.getLogger("wallet.ts");

type Address = string;

// Returns the projected MORPHO rewards for a given balance of
// YTs held over a year. This computation is based on the data from
// the morpho rewards API.
export async function getProjectedMorphoRewards(user: Address, series: Series): Promise<BigNumber> {
  const [tokenBuilder, morphoData, scale] = await Promise.all([
    getContractBuilder("Token"),
    getMorphoRewards(series.adapter),
    chainApi.getScale(series.adapter),
  ]);
  const [adapterTargetBalance, userYTBalance] = await Promise.all([
    tokenBuilder(series.target).balanceOf(series.adapter),
    tokenBuilder(series.yt).balanceOf(user),
  ]);

  const timeDelta = dayjs
    .unix(Number(morphoData.currentEpoch.epoch.finalTimestamp))
    .diff(dayjs.unix(Number(morphoData.currentEpoch.epoch.initialTimestamp)), "seconds");
  const rewardsPerEpoch = new BigNumber(morphoData.currentEpochProjectedRewards);
  const rewardsPerYear = rewardsPerEpoch.div(timeDelta).times(ONE_YEAR_SECONDS);

  const rewardsPerUnderlying = rewardsPerYear
    .div(ethersToBn(adapterTargetBalance, series.decimals))
    .times(scale);

  return rewardsPerUnderlying.times(ethersToBn(userYTBalance, series.decimals));
}

const rewardsProjecterByToken = {
  MORPHO: getProjectedMorphoRewards,
};

export interface ProjectedReward {
  token: Address;
  symbol: string;
  amount: BigNumber;
}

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

// Returns the accrued MORPHO rewards for a given user. This distribution
// is based on our off-chain calculation of the rewards.
export async function getProof(
  userAddress: string
): Promise<{ epoch: string; claimable: BigNumber; proof: string }> {
  const distribution = await fetch(DISTRIBUTION_URL).then((res) => res.json());
  const userData = distribution.proofs[userAddress.toLowerCase()];

  if (!userData) {
    throw new Error("No proof found for user");
  }

  return {
    epoch: distribution.epoch,
    claimable: new BigNumber(userData.amount).div(new BigNumber(10).pow(BASE_PRECISION)),
    proof: userData.proof,
  };
}

async function getAccruedMorpho(user: Address): Promise<BigNumber> {
  const { claimable } = await getProof(user);
  return claimable;
}

const CROP_ABI = [
  "function rewarded(address) external view returns (uint256)",
  "function reward() external view returns (address)",
];

async function getAccruedFromCrop(user: Address, series: Series): Promise<BigNumber> {
  const adapter = new ethers.Contract(series.adapter, CROP_ABI, getProvider(getNetwork()));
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
  MORPHO: getAccruedMorpho,
};

export interface RewardToken {
  token: Address;
  symbol: string;
  accrued?: BigNumber;
  priceUsd?: BigNumber;
}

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

      const accrued = fetcher ? await fetcher(user, series) : new BigNumber(0);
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

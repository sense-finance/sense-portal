import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import { DefiLlamaData } from "@/types/models";
import globalLog from "@/lib/logger";
import { getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { ethersToBn } from "@/lib/bignumber";
import { dayjs } from "@/lib/dayjs";
import { getNetwork, getProvider } from "@/lib/network";
import { ONE_YEAR_SECONDS } from "@/lib/constants";
import { backendApi } from "@/lib/api";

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

async function getAccruedMorpho(user: Address, series: Series): Promise<BigNumber> {
  // Probably will call `getProof`?
  return new BigNumber(0);
}

const CROP_ABI = [
  "function rewarded(address) external view returns (uint256)",
  "function reward() external view returns (address)",
];

async function getAccruedFromCrop(user: Address, series: Series): Promise<BigNumber> {
  const adapter = new ethers.Contract(series.adapter, CROP_ABI, getProvider(getNetwork()));
  const rewardTokenAddress = await adapter.reward();
  const rewardTokenContract = await getContractByAddressAndAbi(rewardTokenAddress, "Token");

  const [rewardTokenDecimals, compAccrued] = await Promise.all([
    rewardTokenContract.decimals(),
    adapter.rewarded(user),
  ]);

  return ethersToBn(compAccrued, rewardTokenDecimals);
}

const rewardsFetcherByToken = {
  COMP: getAccruedFromCrop,
  MORPHO: getAccruedMorpho,
};

export async function getAccruedRewards(
  data: DefiLlamaData,
  user: Address,
  series: Series
): Promise<Array<DefiLlamaData["rewardTokens"][number]>> {
  const rewardTokenPrices = await backendApi.getLatestPrices(data.rewardTokens.map((t) => t.symbol));
  const rewardTokensWithAccruedAmount = await Promise.all(
    data.rewardTokens.map(async (token) => {
      const fetcher = rewardsFetcherByToken[token.symbol.toUpperCase()];
      log.warn(`Found no fetcher for token ${token.symbol}.`);

      const accrued = fetcher ? await fetcher(user, series) : new BigNumber(0);

      return {
        ...token,
        accrued,
        priceUsd: new BigNumber(rewardTokenPrices[token.symbol]) ?? new BigNumber(0),
      };
    })
  );

  return rewardTokensWithAccruedAmount;
}

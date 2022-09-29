import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import { DefiLlamaData } from "@/types/models";
import globalLog from "@/lib/logger";
import { getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { ethersToBn } from "@/lib/bignumber";
import { dayjs } from "@/lib/dayjs";
import { Series } from "../graph";
import { getNetwork, getProvider } from "@/lib/network";
import { getMorphoRewards } from "../partners";
import { ONE_YEAR_SECONDS } from "../../constants";

const log = globalLog.getLogger("wallet.ts");

type Address = string;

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

async function getAccruedMorpho(user: Address, series: Series): Promise<BigNumber> {
  const [tokenBuilder, morphoData] = await Promise.all([
    getContractBuilder("Token"),
    getMorphoRewards(series.adapter),
  ]);
  const adapterTargetBalance = tokenBuilder(series.target).balanceOf(series.adapter);

  const timeDelta = dayjs
    .unix(morphoData.currentEpoch.epoch.finalTimestamp)
    .diff(dayjs.unix(morphoData.currentEpoch.epoch.initialTimestamp), "seconds");
  const rewardsPerEpoch = new BigNumber(morphoData.currentEpochProjectedRewards);
  const rewardsPerYear = rewardsPerEpoch.div(timeDelta).times(ONE_YEAR_SECONDS);

  const rewardsPerTarget = rewardsPerYear.div(ethersToBn(adapterTargetBalance, series.decimals));

  return rewardsPerTarget;
}

const rewardsFetcherByToken = {
  COMP: getAccruedFromCrop,
  MORPHO: getAccruedMorpho,
};

export async function getAccruedRewards(
  data: DefiLlamaData,
  user: Address,
  series: Series
): Promise<Array<DefiLlamaData["rewardTokens"][number] & { accrued: BigNumber }>> {
  const rewardTokensWithAccruedAmount = await Promise.all(
    data.rewardTokens.map(async (token) => {
      const fetcher = rewardsFetcherByToken[token.symbol.toUpperCase()];
      log.warn(`Found no fetcher for token ${token.symbol}.`);

      const accrued = fetcher ? await fetcher(user, series) : new BigNumber(0);

      return {
        ...token,
        accrued,
      };
    })
  );

  return rewardTokensWithAccruedAmount;
}

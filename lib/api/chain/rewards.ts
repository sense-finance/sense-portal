import BigNumber from "bignumber.js";
import { DefiLlamaData } from "@/types/models";
import globalLog from "@/lib/logger";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { ethersToBn } from "@/lib/bignumber";
import { Series } from "../graph";

const log = globalLog.getLogger("wallet.ts");

type Address = string;

async function getAccruedComp(user: Address, series: Series): Promise<BigNumber> {
  const adapter = await getContractByAddressAndAbi(series.adapter, "CAdapter");
  const rewardTokenAddress = await adapter.reward();
  const rewardTokenContract = await getContractByAddressAndAbi(rewardTokenAddress, "Token");

  const [rewardTokenDecimals, compAccrued] = await Promise.all([
    rewardTokenContract.decimals(),
    adapter.compAccrued(user),
  ]);

  return ethersToBn(compAccrued, rewardTokenDecimals);
}

async function getAccruedMorpho(user: Address, series: Series): Promise<BigNumber> {
  return new BigNumber(0);
}

const rewardsFetcherByToken = {
  COMP: getAccruedComp,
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

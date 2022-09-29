import BigNumber from "bignumber.js";
import { DefiLlamaData, SeriesInitialized } from "@/types/models";
import globalLog from "@/lib/logger";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { ethersToBn } from "@/lib/bignumber";

const log = globalLog.getLogger("wallet.ts");

type Address = string;

async function getAccruedComp(user: Address, series: SeriesInitialized): Promise<BigNumber> {
  const adapter = await getContractByAddressAndAbi(series.adapter, "CAdapter");
  const comptrollerAddress = await adapter.COMPTROLLER();
  const comptroller = await getContractByAddressAndAbi(comptrollerAddress, "Comptroller");
  const compAccrued = await comptroller.callStatic.claimComp(user);
  console.log("compAccrued for address", user, "is", compAccrued.toString());

  return ethersToBn(compAccrued, series.decimals);
}

async function getAccruedMorpho(user: Address, series: SeriesInitialized): Promise<BigNumber> {
  return new BigNumber(0);
}

const rewardsFetcherByToken = {
  COMP: getAccruedComp,
  MORPHO: getAccruedMorpho,
};

export async function getAccruedRewards(
  data: DefiLlamaData,
  user: Address,
  series: SeriesInitialized
): Promise<Map<string, { symbol: string; accrued: BigNumber }>> {
  const accruedRewardsArray = await Promise.all(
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

  type TokenWithRewards = DefiLlamaData["rewardTokens"][number] & { accrued: BigNumber };
  const accruedRewards = new Map<string, TokenWithRewards>();
  for (const token of accruedRewardsArray) {
    accruedRewards.set(token.address, token);
  }

  return accruedRewards;
}

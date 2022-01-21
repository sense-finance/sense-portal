import BigNumber from "bignumber.js";

import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { SeriesInitialized } from "@/types/models";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { getActiveSeries as graphGetSeries } from "@/lib/api/graph";

// Function to get the initialized series from the `Divider` contract.
// @param onlyActive - whether or not to only fetch series that have not yet matured.
// @param target -  the name of the target token, or leave empty for all series
//
// @returns Promise<SeriesInitialized[]> - the initialized series
export async function getActiveSeries(target?: string): Promise<SeriesInitialized[]> {
  return graphGetSeries(target);
}

export async function getScale(series: SeriesInitialized): Promise<BigNumber> {
  const adapter = await getContractByAddressAndAbi(series.adapter, "BaseAdapter");
  const scale = await adapter.callStatic.scale();
  return ethersToBn(scale, SENSE_FIXED_PRECISION);
}

export async function getSeriesMScale(series: SeriesInitialized): Promise<BigNumber> {
  const divider = await getContract("Divider");
  const seriesFromMapping = await divider.series(series.adapter, series.maturity.unix());
  return ethersToBn(seriesFromMapping.mscale, SENSE_FIXED_PRECISION);
}

export async function getSenseSupportedTargets(): Promise<Set<string>> {
  const series = await getActiveSeries();
  return new Set(series.map((s) => s.targetName));
}

import BigNumber from "bignumber.js";

import { getContract, getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { SeriesWithPool, SeriesInitialized } from "@/types/models";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { graphApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { getPTPrice, getTargetPerPT } from ".";

// Function to get all active series
// @param target - the name of the target token, or leave empty for all series
//
// @returns Promise<SeriesWithPool[]> - the initialized series
export async function getActiveSeries(target?: string): Promise<SeriesWithPool[]> {
  const series = await graphApi.getActiveSeries(getNetwork(), target);
  const prices = await Promise.all(series.map((s) => getTargetPerPT(s)));

  return series.filter((s, i) => prices[i] !== null);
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

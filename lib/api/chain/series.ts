import BigNumber from "bignumber.js";

import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { SeriesWithPool, SeriesInitialized } from "@/types/models";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { graphApi } from "@/lib/api";

// Function to get all active series
// @param target -  the name of the target token, or leave empty for all series
//
// @returns Promise<SeriesWithPool[]> - the initialized series
export async function getActiveSeries(target?: string): Promise<SeriesWithPool[]> {
  const series = await graphApi.getActiveSeries(target);
  return Promise.all(
    series.map(async (s) => {
      const cap = await getAdapterCap(s);
      return { ...s, cap };
    })
  );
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

export async function getAdapterCap(series: SeriesInitialized): Promise<BigNumber> {
  const divider = await getContract("Divider");
  const meta = await divider.adapterMeta(series.adapter);

  return ethersToBn(meta.guard, series.decimals);
}

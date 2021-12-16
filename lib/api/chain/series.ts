import BigNumber from "bignumber.js";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { SeriesInitialized } from "@/types/models";
import { getNetwork } from "@/lib/network";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";

// Function to get the initialized series from the `Divider` contract.
// @param onlyActive - whether or not to only fetch series that have not yet matured.
// @param target -  the name of the target token, or leave empty for all series
//
// @returns Promise<SeriesInitialized[]> - the initialized series
export async function getSeries({
  onlyActive,
  target,
}: {
  onlyActive: boolean;
  target?: string;
}): Promise<SeriesInitialized[]> {
  const divider = await getContract("Divider");
  const address = target ? await findAddress(target, getNetwork()) : null;
  const eventFilter = divider.filters.SeriesInitialized(null, null, null, null, null, address);
  const series = await divider.queryFilter(eventFilter);

  const now = dayjs();
  const decodedSeries = series
    .map((s) => s.decode?.(s.data, s.topics))
    .map((s) => ({ ...s, maturity: dayjs.unix(s.maturity.toNumber()) }));

  return onlyActive ? decodedSeries.filter((s) => !s.maturity.isBefore(now)) : decodedSeries;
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
  const series = await getSeries({ onlyActive: true });
  const names = await Promise.all(
    series.map((s) => getContractByAddressAndAbi(s.target, "Token").then((t) => t.name()))
  );
  return new Set(names);
}

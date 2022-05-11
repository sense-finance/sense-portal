import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { SeriesWithPool, SeriesInitialized } from "@/types/models";
import { Series } from "@/lib/api/graph";
import { DEPRECATED_ADAPTERS, SENSE_FIXED_PRECISION, TEST_ADAPTER_ADDRESSES } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { graphApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { getTargetPerPT } from ".";
import { getBalance } from "./token";

// Function to get all active series
// @param target - the name of the target token, or leave empty for all series
//
// @returns Promise<SeriesWithPool[]> - the initialized series
export async function getActiveSeries(target?: string): Promise<SeriesWithPool[]> {
  const series = await graphApi.getActiveSeries(getNetwork(), target);
  const prices = await Promise.all(series.map((s) => getTargetPerPT(s)));

  return Promise.all(
    series
      // Filter out series that are not initialized.
      .filter((_s, i) => prices[i] !== null)
      // Filter out series from test adapters.
      .filter((s) => !TEST_ADAPTER_ADDRESSES.includes(ethers.utils.getAddress(s.adapter)))
      // Filter out series from deprecated adapters.
      .filter((s) => !DEPRECATED_ADAPTERS.includes(s.adapter.toLowerCase()))
      .map(async (s) => {
        const [[balance], cap, guarded] = await Promise.all([
          getBalance(s.target, s.adapter),
          getAdapterCap(s),
          getGuarded(),
        ]);
        return {
          ...s,
          targetBalance: balance,
          cap,
          guarded,
          pool: { ...s.pool },
        };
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

export async function getAdapterCap(series: SeriesInitialized | Series): Promise<BigNumber> {
  const divider = await getContract("Divider");
  const meta = await divider.adapterMeta(series.adapter);

  return ethersToBn(meta.guard, series.decimals);
}

export async function getGuarded(): Promise<boolean> {
  const divider = await getContract("Divider");
  return divider.guarded();
}

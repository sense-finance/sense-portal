import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { SeriesWithPool, SeriesInitialized } from "@/types/models";
import { Series } from "@/lib/api/graph";
import { DEPRECATED_ADAPTERS, SENSE_FIXED_PRECISION, TEST_ADAPTER_ADDRESSES } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { graphApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { getTotalSupply } from "./token";

// Function to get all active series
// @param target - the name of the target token, or leave empty for all series
//
// @returns Promise<SeriesWithPool[]> - the initialized series
export async function getActiveSeries(target?: string): Promise<SeriesWithPool[]> {
  const series = await graphApi.getActiveSeries(getNetwork(), target);

  return Promise.all(
    series
      // Filter out series that are not initialized.
      .filter((s) => new BigNumber(s.pool.pTBalance).gt(0) && new BigNumber(s.pool.targetBalance).gt(0))
      // Filter out series from test adapters.
      .filter((s) => !TEST_ADAPTER_ADDRESSES.includes(ethers.utils.getAddress(s.adapter)))
      // Filter out series from deprecated adapters.
      .filter((s) => !DEPRECATED_ADAPTERS.includes(s.adapter.toLowerCase()))
      .map(async (s) => {
        const [cap, guarded, totalSupply] = await Promise.all([
          getAdapterCap(s),
          getGuarded(),
          getTotalSupply(s.pool.address),
        ]);
        return {
          ...s,
          cap,
          guarded,
          pool: {
            ...s.pool,
            ts: new BigNumber(s.pool.ts),
            totalSupply,
            underlyingVolume: new BigNumber(s.pool.underlyingVolume),
            impliedRate: new BigNumber(s.pool.impliedRate),
            targetBalance: new BigNumber(s.pool.targetBalance),
            ptBalance: new BigNumber(s.pool.pTBalance),
            lpShareTotalSupply: new BigNumber(s.pool.lpShareTotalSupply),
            initScale: new BigNumber(s.pool.initScale),
          },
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

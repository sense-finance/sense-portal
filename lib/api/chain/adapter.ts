import { graphApi } from "@/lib/api";
import { ethersToBn } from "@/lib/bignumber";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { getNetwork } from "@/lib/network";
import { AdapterMeta, AdapterMode, AdapterParams } from "@/types/models";

export async function getAllAdapters(): Promise<AdapterMeta> {
  return graphApi.getAdapters(getNetwork());
}

export async function getAdapterParams(address: string): Promise<AdapterParams> {
  const adapter = await getContractByAddressAndAbi(address, "BaseAdapter");
  const [params, ifee] = await Promise.all([
    adapter
      .adapterParams()
      .catch(() =>
        Promise.all([
          adapter.oracle(),
          adapter.stake(),
          adapter.stakeSize(),
          adapter.minm(),
          adapter.maxm(),
          adapter.tilt(),
          adapter.level(),
        ])
      )
      .then(([oracle, stake, stakeSize, minm, maxm, tilt, level]) => ({
        oracle,
        stake,
        stakeSize,
        minm,
        maxm,
        tilt,
        level,
      })),
    adapter.ifee(),
  ]);
  const stake = await getContractByAddressAndAbi(params.stake, "Token");
  const [stakeSymbol, stakeDecimals] = await Promise.all([stake.symbol(), stake.decimals()]);
  return {
    ...params,
    mode: params.mode === 0 ? AdapterMode.Monthly : AdapterMode.Weekly,
    minm: params.minm.toNumber(),
    maxm: params.maxm.toNumber(),
    stakeSize: ethersToBn(params.stakeSize, stakeDecimals),
    stakeSymbol,
    ifee: ethersToBn(ifee, SENSE_FIXED_PRECISION).times(100),
    tilt: ethersToBn(params.tilt, SENSE_FIXED_PRECISION).times(100),
  };
}

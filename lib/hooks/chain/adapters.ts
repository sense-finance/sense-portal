import { chainApi } from "@/lib/api";
import { getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import log from "@/lib/logger";
import { AdapterMeta } from "@/types/models";
import useSWR, { SWRResponse } from "swr";

export function useAdapters(): { adapters?: AdapterMeta[] } & SWRResponse<AdapterMeta[]> {
  const response = useSWR("adapters", chainApi.getAllRLVAdapters);

  if (response.error) log.error(response.error);

  return {
    adapters: response.data,
    ...response,
  };
}

interface SupportedTarget {
  symbol: string | null;
  address: string;
}
export function useSupportedTargets(
  factoryAddress?: string
): { supportedTargets?: SupportedTarget[] } & SWRResponse<SupportedTarget[]> {
  const response = useSWR(factoryAddress ? `supportedTargets/${factoryAddress}` : undefined, async () => {
    if (!factoryAddress) return [];

    const [factory, tokenBuilder] = await Promise.all([
      getContractByAddressAndAbi(factoryAddress, "OwnableERC4626Factory"),
      getContractBuilder("Token"),
    ]);
    const evts = await factory.queryFilter(factory.filters.TargetSupported(null, null));

    const targetsSupported = evts.reduce((acc, evt) => {
      if (!evt.args) return acc;
      if (evt.args.supported) {
        acc.add(evt.args.target);
      } else {
        acc.delete(evt.args.target);
      }
      return acc;
    }, new Set<string>());

    return Promise.all(
      [...targetsSupported].map(async (t) => {
        const symbol = await tokenBuilder(t)
          .symbol()
          .catch((_e) => null);
        return { symbol, address: t };
      })
    );
  });

  if (response.error) log.error(response.error);

  return {
    supportedTargets: response.data,
    ...response,
  };
}

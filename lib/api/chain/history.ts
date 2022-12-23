import BigNumber from "bignumber.js";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractBuilder } from "@/lib/contracts";
import { graphApi } from "@/lib/api";
import { ethersToBn } from "@/lib/bignumber";
import { peripherySigToName } from "@/lib/utils";
import { BASE_PRECISION } from "@/lib/constants";
import { getNetwork } from "@/lib/network";
import { Pool, SeriesInitialized } from "@/types/models";

export async function getSwapHistory(account: string): Promise<any> {
  const periphery = await getContract("Periphery");
  const adapterBuilder = await getContractBuilder("BaseAdapter");
  const swaps = await periphery.queryFilter(periphery.filters.Swapped(account));
  const _pools = await graphApi.getPoolsById(
    getNetwork(),
    swaps.map((s) => s.args?.poolId)
  );
  const pools = _pools.reduce<{ [poolId: string]: Pool & { series: SeriesInitialized } }>((acc, p) => {
    acc[p.poolId] = p;
    return acc;
  }, {});

  return Promise.all(
    swaps.map(async (swap) => {
      if (!swap.args) return null;
      const pool = pools[swap.args.poolId];
      const block = await swap.getBlock();
      const assetInIsTarget = swap.args.assetIn.toLowerCase() === pool.series.target.toLowerCase();
      const action = peripherySigToName(periphery, swap.args.sig);

      const isYT = action.includes("YT");
      const isUnderlying = action.includes("Underlying");

      const ptOrYT = isYT ? "yt" : "pt";
      const targetOrUnderlying = isUnderlying ? "underlying" : "target";
      const assetInKind = assetInIsTarget ? targetOrUnderlying : ptOrYT;
      const assetOutKind = assetInIsTarget ? ptOrYT : targetOrUnderlying;

      const tSwapped = ethersToBn(
        assetInIsTarget ? swap.args.amountIn : swap.args.amountOut,
        pool.series.decimals
      );
      const zcSwapped = ethersToBn(
        assetInIsTarget ? swap.args.amountOut : swap.args.amountIn,
        pool.series.decimals
      );

      let targetOrUnderlyingSwapped = tSwapped;
      if (isYT) {
        const ifee = new BigNumber(pool.series.issuanceFee);
        const tIn = tSwapped.div(new BigNumber(1).minus(ifee));
        targetOrUnderlyingSwapped = tIn.minus(tSwapped);
      }
      if (isUnderlying) {
        const scale = await adapterBuilder(pool.series.adapter).callStatic.scale({ blockTag: block.number });
        targetOrUnderlyingSwapped = tSwapped.times(ethersToBn(scale, BASE_PRECISION));
      }

      const tokenIn = {
        kind: assetInKind,
        amount: assetInIsTarget ? targetOrUnderlyingSwapped : zcSwapped,
      };
      const tokenOut = {
        kind: assetOutKind,
        amount: assetInIsTarget ? zcSwapped : targetOrUnderlyingSwapped,
      };
      const reverseTokens = isYT;
      return {
        poolId: swap.args.poolId,
        timestamp: dayjs.unix(block.timestamp),
        hash: swap.transactionHash,
        action,
        targetName: pool.series.targetName,
        underlyingName: pool.series.underlyingName,
        maturity: pool.series.maturity,
        tokenIn: reverseTokens ? tokenOut : tokenIn,
        tokenOut: reverseTokens ? tokenIn : tokenOut,
      };
    })
  );
}

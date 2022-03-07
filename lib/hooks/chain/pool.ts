import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { SeriesWithPool, SeriesInitialized, Pool } from "@/types/models";
import { TEN_SECONDS_MS, ONE_DAY_MS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";

const log = globalLog.getLogger("hooks/chain/pool.ts");

export function usePools() {
  const response = useSWR(`pools`, chainApi.getPools, { refreshInterval: ONE_DAY_MS });

  return {
    pools: response.data,
    ...response,
  };
}

export enum SwapDirection {
  FromTarget,
  ToTarget,
}

type SpotPriceParams = {
  series: SeriesWithPool | undefined;
  direction: SwapDirection;
};

export function useZeroPrice({ series, direction }: SpotPriceParams) {
  const response = useSWR<BigNumber>(
    series ? `/price/zero/series/${series.adapter}/${series.maturity.unix()}/${direction}` : null,
    () => {
      if (!series) return new BigNumber(0);
      return direction === SwapDirection.FromTarget
        ? chainApi.getZeroPerTarget(series)
        : chainApi.getTargetPerZero(series);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );
  const price = response.data;
  if (response.error) log.error(response.error);

  return {
    price,
    ...response,
  };
}

export function useClaimPrice({ series, direction }: SpotPriceParams) {
  const response = useSWR<BigNumber>(
    series ? `/price/claim/series/${series.adapter}/${series.maturity.unix()}/${direction}` : null,
    () => {
      if (!series) return new BigNumber(0);
      return direction === SwapDirection.FromTarget
        ? chainApi.getClaimPerTarget(series)
        : chainApi.getTargetPerClaim(series);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );
  if (response.error) log.error(response.error);

  return {
    price: response.data,
    ...response,
  };
}

export function useAddLiquidityPreview(
  pool: Pool,
  series: SeriesInitialized,
  amount: BigNumber,
  inputToken: { address: string; decimals?: number },
  opts: { sellClaims: boolean }
) {
  const response = useSWR(
    amount.isZero() || !inputToken.decimals
      ? null
      : `${series.adapter}/${series.maturity.unix()}/add-liquidity/${amount.toFixed()}/${inputToken.address}`,
    async () => {
      const periphery = await getContract("Periphery", true);
      const addLiquidity =
        inputToken.address === series.target
          ? periphery.callStatic.addLiquidityFromTarget
          : periphery.callStatic.addLiquidityFromUnderlying;

      log.debug(
        "Calling `Periphery.addLiquidity*` with:",
        JSON.stringify({
          adapter: series.adapter,
          maturity: series.maturity.unix(),
          amount: bnToEthers(amount, inputToken.decimals).toString(),
          mode: opts.sellClaims ? "sell claims" : "hodl claims",
        })
      );

      const [targetAmount, issuedClaimsAmount, lpShareAmount] = await addLiquidity(
        series.adapter,
        series.maturity.unix(),
        bnToEthers(amount, inputToken.decimals),
        opts.sellClaims ? 0 : 1
      );

      const res = {
        targetAmount: ethersToBn(targetAmount, series.decimals),
        issuedClaimsAmount: ethersToBn(issuedClaimsAmount, series.decimals),
        lpShareAmount: ethersToBn(lpShareAmount, pool.decimals),
      };
      log.debug(
        "`Periphery.addLiquidity*` returned:",
        JSON.stringify({
          targetAmount: res.targetAmount.toString(),
          issuedClaimsAmount: res.issuedClaimsAmount.toString(),
          lpShareAmount: res.lpShareAmount.toString(),
        })
      );
      return res;
    }
  );

  return {
    targetAmount: response.data?.targetAmount,
    issuedClaimsAmount: response.data?.issuedClaimsAmount,
    lpShareAmount: response.data?.lpShareAmount,
    ...response,
  };
}

export function useRemoveLiquidityPreview(
  series: SeriesInitialized,
  amount: BigNumber,
  outputToken: { address: string; decimals?: number }
) {
  const response = useSWR(
    amount.isZero()
      ? null
      : `${series.adapter}/${series.maturity.unix()}/remove-liquidity/${amount.toFixed()}/${
          outputToken.address
        }`,
    async () => {
      const peripheryContract = await getContract("Periphery", true);
      const liquidityToTarget = outputToken.address === series.target;
      const removeLiquidity = liquidityToTarget
        ? peripheryContract.callStatic.removeLiquidityToTarget
        : peripheryContract.callStatic.removeLiquidityToUnderlying;

      log.debug(
        "Calling `Periphery.removeLiquidity*` with:",
        JSON.stringify({
          adapter: series.adapter,
          maturity: series.maturity.unix(),
          amount: bnToEthers(amount, outputToken.decimals).toString(),
          minAmountsOut: [0, 0],
          minAccepted: 0,
        })
      );
      // TODO: handle `removeLiquidity` when it return a `zBal` (PT balance) as well,
      // which occurs when the Series is past maturity and the Periphery is unable to redeem the Principal Tokens it removes from the pool.
      // This is an edge case and will only happen when principal redemption is "restricted".
      const { uBal, tBal } = await removeLiquidity(
        series.adapter,
        series.maturity.unix(),
        bnToEthers(amount, outputToken.decimals).toString(),
        // Since we are using this to know the amount we're getting, these can be dummy values.
        // More info here:
        // https://github.com/balancer-labs/docs-developers/blob/main/resources/joins-and-exits/pool-exits.md#minamountsout
        [0, 0],
        0
      );

      const res = {
        targetAmount: ethersToBn(liquidityToTarget ? tBal : 0, series.decimals),
        underlyingAmount: ethersToBn(liquidityToTarget ? 0 : uBal, outputToken.decimals),
      };
      log.debug(
        "`Periphery.removeLiquidity*` returned:",
        JSON.stringify({
          underlyingAmount: res.underlyingAmount.toString(),
          targetAmount: res.targetAmount.toString(),
        })
      );
      return res;
    }
  );

  return {
    targetAmount: response.data?.targetAmount,
    underlyingAmount: response.data?.underlyingAmount,
    ...response,
  };
}

export function useSwapFee(pool: Pool) {
  const response = useSWR<{ targetInSwapFee: BigNumber; zeroInSwapFee: BigNumber }>(
    pool ? `/pool/${pool.poolId}/swap-fees` : null,
    async () => {
      const space = await getContractByAddressAndAbi(pool.address, "Space");
      const [g1, g2] = await Promise.all([space.g1(), space.g2()]);
      return {
        targetInSwapFee: new BigNumber(1).minus(ethersToBn(g1, SENSE_FIXED_PRECISION)),
        zeroInSwapFee: ethersToBn(g2, SENSE_FIXED_PRECISION).minus(1),
      };
    }
  );
  if (response.error) log.error(response.error);

  return {
    targetInSwapFee: response.data?.targetInSwapFee,
    zeroInSwapFee: response.data?.zeroInSwapFee,
    ...response,
  };
}

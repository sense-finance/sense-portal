import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { SeriesWithPool, SeriesInitialized, Pool } from "@/types/models";
import { TEN_SECONDS_MS, ONE_DAY_MS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { PoolLiquidity } from "@/lib/api/chain/pool";

const log = globalLog.getLogger("hooks/chain/pool.ts");

export function usePools() {
  const response = useSWR(`pools`, chainApi.getPools, {
    revalidateOnFocus: false,
    refreshInterval: ONE_DAY_MS,
  });

  if (response.error) log.error(response.error);

  return {
    pools: response.data,
    ...response,
  };
}

export function useTokenPrices(series) {
  const response = useSWR(
    series ? `/prices/series/${series.adapter}/${series.maturity.unix()}/` : null,
    async () => {
      if (!series) return [new BigNumber(0), new BigNumber(0), new BigNumber(0), new BigNumber(0)];
      return Promise.all([
        chainApi.getPTPerTarget(series),
        chainApi.getTargetPerPT(series),
        chainApi.getYTPerTarget(series),
        chainApi.getTargetPerYT(series),
      ]);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  const [ptPerTarget, targetPerPT, ytPerTarget, targetPerYT] = response?.data ?? [];

  return {
    ptPerTarget,
    targetPerPT,
    ytPerTarget,
    targetPerYT,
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

export function usePTPrice({ series, direction }: SpotPriceParams) {
  const response = useSWR<BigNumber | null>(
    series ? `/price/pt/series/${series.adapter}/${series.maturity.unix()}/${direction}` : null,
    () => {
      if (!series) return new BigNumber(0);
      return direction === SwapDirection.FromTarget
        ? chainApi.getPTPerTarget(series)
        : chainApi.getTargetPerPT(series);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    price: response.data,
    ...response,
  };
}

export function useYTPrice({ series, direction }: SpotPriceParams) {
  const response = useSWR<BigNumber | null>(
    series ? `/price/yt/series/${series.adapter}/${series.maturity.unix()}/${direction}` : null,
    () => {
      if (!series) return new BigNumber(0);
      return direction === SwapDirection.FromTarget
        ? chainApi.getYTPerTarget(series)
        : chainApi.getTargetPerYT(series);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    price: response.data,
    ...response,
  };
}

export function useYTsIssuedPerTarget(series?: SeriesWithPool) {
  const response = useSWR<BigNumber>(
    series ? `/series/${series?.adapter}/${series?.maturity}/ytsIssuedPerTarget` : null,
    () => {
      if (!series) return new BigNumber(0);
      return chainApi.getYTsIssuedPerTarget(series);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    ytsIssuedPerTarget: response.data,
    ...response,
  };
}

export function useAddLiquidityPreview(
  pool: Pool,
  series: SeriesInitialized,
  amount: BigNumber,
  inputToken: { address: string; decimals?: number },
  opts: { sellYTs: boolean }
) {
  const response = useSWR(
    amount.isZero() || !inputToken.decimals
      ? null
      : `${series.adapter}/${series.maturity.unix()}/add-liquidity/${amount.toFixed()}/${inputToken.address}`,
    async () => {
      const periphery = await getContract("Periphery", true);
      const addLiquidity =
        inputToken.address.toLowerCase() === series.target.toLowerCase()
          ? periphery.callStatic.addLiquidityFromTarget
          : periphery.callStatic.addLiquidityFromUnderlying;
      const amountIn = bnToEthers(amount, inputToken.decimals);

      log.debug(
        "Calling `Periphery.addLiquidity*` with:",
        JSON.stringify({
          adapter: series.adapter,
          maturity: series.maturity.unix(),
          amount: amountIn.toString(),
          mode: opts.sellYTs ? "sell yts" : "hodl yts",
          minBptOut: 0,
        })
      );

      const [targetAmount, issuedYTsAmount, lpShareAmount] = await addLiquidity(
        series.adapter,
        series.maturity.unix(),
        amountIn,
        opts.sellYTs ? 0 : 1,
        0
      );

      const res = {
        targetAmount: ethersToBn(targetAmount, series.decimals),
        issuedYTsAmount: ethersToBn(issuedYTsAmount, series.decimals),
        totalLpShareAmount: ethersToBn(lpShareAmount, pool.decimals),
      };

      log.debug(
        "`Periphery.addLiquidity*` returned:",
        JSON.stringify({
          targetAmount: res.targetAmount.toString(),
          issuedYTsAmount: res.issuedYTsAmount.toString(),
          totalLpShareAmount: res.totalLpShareAmount.toString(),
        })
      );

      return res;
    }
  );

  if (response.error) log.error(response.error);

  return {
    targetAmount: response.data?.targetAmount,
    issuedYTsAmount: response.data?.issuedYTsAmount,
    totalLpShareAmount: response.data?.totalLpShareAmount,
    ...response,
  };
}

export function useRemoveLiquidityPreview(
  series: SeriesWithPool,
  _amount: BigNumber,
  outputToken: { address: string; decimals?: number }
) {
  const response = useSWR(
    _amount.isZero()
      ? null
      : `${series.adapter}/${series.maturity.unix()}/remove-liquidity/${_amount.toFixed()}/${
          outputToken.address
        }`,
    async () => {
      const peripheryContract = await getContract("Periphery", true);
      const liquidityToTarget = outputToken.address === series.target;
      const removeLiquidity = liquidityToTarget
        ? peripheryContract.callStatic.removeLiquidity
        : peripheryContract.callStatic.removeLiquidityAndUnwrapTarget;
      const amount = bnToEthers(_amount, series.pool.decimals);

      log.debug(
        "Calling `Periphery.removeLiquidity*` with:",
        JSON.stringify({
          adapter: series.adapter,
          maturity: series.maturity.unix(),
          amount: amount.toString(),
          minAmountsOut: [0, 0],
          minAccepted: 0,
          intoTarget: true,
        })
      );
      // TODO: handle `removeLiquidity` when it return a `zBal` (PT balance) as well,
      // which occurs when the Series is past maturity and the Periphery is unable to redeem the Principal Tokens it removes from the pool.
      // This is an edge case and will only happen when principal redemption is "restricted".
      const { uBal, tBal, ptBal } = await removeLiquidity(
        series.adapter,
        series.maturity.unix(),
        amount,
        // Since we are using this to know the amount we're getting, these can be dummy values.
        // More info here:
        // https://github.com/balancer-labs/docs-developers/blob/main/resources/joins-and-exits/pool-exits.md#minamountsout
        [0, 0],
        0,
        // Note that we're by default setting intoTarget to true, which means we'll always be
        // removing liquidity into Target. There's a rare edgecase where this will fail –
        // when there's not enough liq in the pool to make the swap from PTs to Target –
        // but we're not checking for that condition and guarding against it just yet (TODO).
        true
      );

      const res = {
        targetAmount: ethersToBn(liquidityToTarget ? tBal : 0, series.decimals),
        underlyingAmount: ethersToBn(liquidityToTarget ? 0 : uBal, outputToken.decimals),
        ptAmount: ethersToBn(ptBal, series.decimals),
      };
      log.debug(
        "`Periphery.removeLiquidity*` returned:",
        JSON.stringify({
          underlyingAmount: res.underlyingAmount.toString(),
          targetAmount: res.targetAmount.toString(),
          ptAmount: res.ptAmount.toString(),
        })
      );
      return res;
    }
  );

  if (response.error) log.error(response.error);

  return {
    targetAmount: response.data?.targetAmount,
    underlyingAmount: response.data?.underlyingAmount,
    ptAmount: response.data?.ptAmount,
    ...response,
  };
}

export function useSwapFee(pool: Pool) {
  const response = useSWR<{ targetInSwapFee: BigNumber; ptInSwapFee: BigNumber }>(
    pool ? `/pool/${pool.poolId}/swap-fees` : null,
    async () => {
      const space = await getContractByAddressAndAbi(pool.address, "Space");
      const [g1, g2] = await Promise.all([space.g1(), space.g2()]);
      return {
        targetInSwapFee: new BigNumber(1).minus(ethersToBn(g1, SENSE_FIXED_PRECISION)),
        ptInSwapFee: ethersToBn(g2, SENSE_FIXED_PRECISION).minus(1),
      };
    },
    { revalidateOnFocus: false }
  );

  if (response.error) log.error(response.error);

  return {
    targetInSwapFee: response.data?.targetInSwapFee,
    ptInSwapFee: response.data?.ptInSwapFee,
    ...response,
  };
}

export function usePoolLiquidity(series?: SeriesWithPool) {
  const response = useSWR<PoolLiquidity>(
    series ? `/pool-liquidity/series/${series.adapter}/${series.maturity.unix()}/` : null,
    () => {
      if (!series) return { targetBalance: new BigNumber(0), ptBalance: new BigNumber(0) };
      return chainApi.getPoolLiquidity(series);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  const { targetBalance, ptBalance } = response.data ?? {};

  return {
    targetBalance,
    ptBalance,
    ...response,
  };
}

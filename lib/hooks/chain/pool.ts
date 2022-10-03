import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { SeriesWithPool, SeriesInitialized, Pool, SwapKind, AutoRoller } from "@/types/models";
import {
  TEN_SECONDS_MS,
  ONE_DAY_MS,
  SENSE_FIXED_PRECISION,
  UNSET_MATURITY_IN_SECONDS,
} from "@/lib/constants";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { PoolLiquidity } from "@/lib/api/chain/pool";
import { useScale } from "./series";
import globalLog from "@/lib/logger";
import { useBalance, useTotalSupply } from "./wallet";
import { isRight, left, Either } from "@/lib/either";
import { ApiResponse } from "./types";
import useAccountsStore from "@/stores/accounts";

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
    async (): Promise<[BigNumber | null, Either<string, BigNumber>, BigNumber | null, BigNumber | null]> => {
      if (!series)
        return [
          new BigNumber(0),
          left("No series was passed as argument to `useTokenPrices`."),
          new BigNumber(0),
          new BigNumber(0),
        ];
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
    targetPerPT: targetPerPT && isRight(targetPerPT) ? targetPerPT.right : new BigNumber(0),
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
  const response = useSWR(
    series ? `/price/pt/series/${series.adapter}/${series.maturity.unix()}/${direction}` : null,
    async () => {
      if (!series) return new BigNumber(0);
      if (direction === SwapDirection.FromTarget) return chainApi.getPTPerTarget(series);

      const targetPerPT = await chainApi.getTargetPerPT(series);
      if (targetPerPT && isRight(targetPerPT)) return targetPerPT.right;
      return new BigNumber(0);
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

export function useSwapFromPTorYTPreview(
  pool: Pool | undefined,
  series: SeriesInitialized | undefined,
  amount: BigNumber,
  fromYTs: boolean
) {
  const { scale } = useScale(series);
  const response = useSWR(
    !scale || !series || !pool
      ? null
      : `${series.adapter}/${series.maturity.unix()}/swap-from-pt-yt/${amount.toFixed()}/${fromYTs}`,
    async () => {
      if (!scale || !series || !pool) return null;
      if (amount.isZero()) return new BigNumber(0);
      if (fromYTs) {
        const targetCombined = amount.div(scale);
        const targetIn = await chainApi.swapTargetForPT(series, pool, amount, SwapKind.GIVEN_OUT);
        return targetIn ? targetCombined.minus(targetIn) : null;
      } else {
        return chainApi.swapPTForTarget(series, pool, amount);
      }
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    tokenOut: response.data,
    ...response,
  };
}

export function useSwapToPTorYTPreview(
  pool: Pool | undefined,
  series: SeriesInitialized | undefined,
  amount: BigNumber,
  inputToken: { address?: string },
  toYTs: boolean,
  kind?: SwapKind
) {
  if (!kind) kind = SwapKind.GIVEN_IN;
  const { scale } = useScale(series);
  const response = useSWR(
    !scale || !series || !pool || !inputToken.address
      ? null
      : `${series.adapter}/${series.maturity.unix()}/swap-to-pt-yt/${
          inputToken.address
        }/${amount.toFixed()}/${toYTs}`,
    async () => {
      if (!scale || !series || !pool || !inputToken.address) return { tokenOut: null, targetOut: null };
      if (amount.isZero()) return { tokenOut: new BigNumber(0), targetOut: new BigNumber(0) };
      const targetIn = inputToken.address.toLowerCase() === series.underlying ? amount.div(scale) : amount;

      if (toYTs) {
        const seriesWithPool = { ...series, pool } as SeriesWithPool;
        const optimizedTargetToBorrow = await chainApi.getBuyYTTargetToBorrow(
          targetIn.toString(),
          seriesWithPool
        );
        if (optimizedTargetToBorrow === null) return { tokenOut: null, targetOut: null };
        const underlyingIn = targetIn.plus(optimizedTargetToBorrow).times(scale);
        const ytsOut = underlyingIn.minus(underlyingIn.times(series.issuanceFee));
        const targetFromPTSale = await chainApi.swapPTForTarget(series, pool, ytsOut, kind);
        const targetOut = targetFromPTSale ? targetFromPTSale.minus(optimizedTargetToBorrow) : null;
        return {
          tokenOut: targetOut ? ytsOut : null,
          targetOut,
        };
      } else {
        return {
          tokenOut: await chainApi.swapTargetForPT(series, pool, targetIn, kind),
          targetOut: new BigNumber(0),
        };
      }
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    tokenOut: response.data?.tokenOut,
    targetOut: response.data?.targetOut,
    ...response,
  };
}

export function useAddLiquidityPreview(
  pool: Pool,
  series: SeriesInitialized,
  amount: BigNumber,
  inputToken: { address: string; decimals?: number },
  opts: { sellYTs: boolean },
  userAddr?: string
) {
  const { balance: lpShareBalance } = useBalance(pool.address, userAddr);
  const key = inputToken.decimals
    ? `${series.adapter}/${series.maturity.unix()}/add-liquidity/${amount.toFixed()}/${inputToken.address}`
    : null;
  const response = useSWR(key, async () => {
    if (amount.isZero())
      return {
        targetAmount: new BigNumber(0),
        issuedYTsAmount: new BigNumber(0),
        totalLpShareAmount: undefined,
      };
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
  });

  if (response.error) log.error(response.error);

  return {
    targetAmount: response.data?.targetAmount,
    issuedYTsAmount: response.data?.issuedYTsAmount,
    lpSharesDelta:
      lpShareBalance && response.data
        ? response.data.totalLpShareAmount?.minus(lpShareBalance) ?? new BigNumber(0)
        : undefined,
    ...response,
  };
}

export function useMigrateLiquidityPreview(
  oldSeries: SeriesWithPool,
  newSeries: SeriesWithPool | undefined,
  amount: BigNumber,
  opts: { sellYTs: boolean; intoTarget: boolean },
  userAddr?: string
) {
  const { balance: dstLpShareBalance } = useBalance(newSeries?.pool.address, userAddr);
  const response = useSWR(
    newSeries
      ? `/migrate-liquidity/from/${oldSeries.adapter}-${oldSeries.maturity.unix()}/to/${
          newSeries.adapter
        }-${newSeries.maturity.unix()}/${amount.toFixed()}/${opts.sellYTs}/${opts.intoTarget}`
      : null,
    async () => {
      if (amount.isZero() || newSeries === undefined)
        return {
          targetAmount: new BigNumber(0),
          ytAmount: new BigNumber(0),
          ptAmount: new BigNumber(0),
          totalLpShareAmount: undefined,
        };
      const peripheryContract = await getContract("Periphery", true);
      const { tAmount, issued, lpShares, ptBal } = await peripheryContract.callStatic.migrateLiquidity(
        oldSeries.adapter,
        newSeries.adapter,
        oldSeries.maturity.unix(),
        newSeries.maturity.unix(),
        bnToEthers(amount, oldSeries.pool.decimals),
        [0, 0], // minAmountsOut
        0, // minAccepted
        opts.sellYTs ? 0 : 1,
        opts.intoTarget,
        0 // minBptOut
      );
      return {
        targetAmount: ethersToBn(tAmount, newSeries.decimals),
        ptAmount: ethersToBn(ptBal, newSeries.decimals),
        ytAmount: ethersToBn(issued, newSeries.decimals),
        totalLpShareAmount: ethersToBn(lpShares, newSeries.pool.decimals),
      };
    }
  );

  if (response.error) log.error(response.error);

  return {
    targetAmount: response.data?.targetAmount,
    ptAmount: response.data?.ptAmount,
    ytAmount: response.data?.ytAmount,
    lpSharesDelta:
      dstLpShareBalance && response.data
        ? response.data.totalLpShareAmount?.minus(dstLpShareBalance) ?? new BigNumber(0)
        : undefined,
    ...response,
  };
}

export function useRemoveLiquidityPreview(
  series: SeriesWithPool,
  _amount: BigNumber,
  sellPTs: boolean,
  outputToken: { address: string; decimals?: number }
) {
  const response = useSWR(
    `${series.adapter}/${series.maturity.unix()}/remove-liquidity/${_amount.toFixed()}/${
      outputToken.address
    }/${sellPTs ? 1 : 0}`,
    async () => {
      if (_amount.isZero())
        return {
          targetAmount: new BigNumber(0),
          underlyingAmount: new BigNumber(0),
          ptAmount: new BigNumber(0),
        };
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
          intoTarget: sellPTs,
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
        // Note that we're sometimes setting intoTarget to true, which means we'll always be
        // removing liquidity into Target. There's a rare edgecase where this will fail –
        // when there's not enough liq in the pool to make the swap from PTs to Target –
        // but we're not checking for that condition and guarding against it just yet (TODO).
        sellPTs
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

export function useSwapFee(pool?: Pool) {
  const response = useSWR<{ targetInSwapFee: BigNumber; ptInSwapFee: BigNumber }>(
    pool ? `/pool/${pool.poolId}/swap-fees` : null,
    async () => {
      if (!pool) return { targetInSwapFee: new BigNumber(0), ptInSwapFee: new BigNumber(0) };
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

export function usePoolLiquidity(series?: SeriesInitialized, pool?: Pool) {
  const response = useSWR<PoolLiquidity>(
    series && pool ? `/pool-liquidity/series/${series.adapter}/${series.maturity.unix()}/` : null,
    () => {
      if (!series || !pool) return { targetBalance: new BigNumber(0), ptBalance: new BigNumber(0) };
      return chainApi.getPoolLiquidity(series, pool);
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

export function useImpliedRateChange(
  series?: SeriesInitialized,
  pool?: Pool,
  targetDelta?: BigNumber,
  ptDelta?: BigNumber,
  lpShareDelta?: BigNumber
) {
  const { scale } = useScale(series);
  const {
    targetBalance,
    ptBalance,
    isValidating: poolLiquidityIsValidating,
    mutate: mutatePoolLiquidity,
  } = usePoolLiquidity(series, pool);
  const {
    totalSupply,
    isValidating: totalSupplyIsValidating,
    mutate: mutateTotalSupply,
  } = useTotalSupply(pool?.address);

  const { data: impliedRateBeforeResp, isValidating: impliedRateBeforeIsValidating } =
    useSWR<BigNumber | null>(
      series && pool && targetBalance && ptBalance && totalSupply && scale
        ? `implied-rate/${pool.poolId}/${targetBalance.toFixed(6)}/${ptBalance.toFixed(
            6
          )}/${totalSupply.toFixed(6)}`
        : null,
      async () => {
        if (!series || !pool || !targetBalance || !ptBalance || !scale || !totalSupply) return null;
        return chainApi.calculateImpliedRate(pool, ptBalance, targetBalance, totalSupply);
      }
    );

  const { data: impliedRateAfterResp, isValidating: impliedRateAfterIsValidating } = useSWR<BigNumber | null>(
    series &&
      pool &&
      targetDelta &&
      ptDelta &&
      targetBalance &&
      ptBalance &&
      totalSupply &&
      scale &&
      lpShareDelta
      ? `implied-rate/${pool.poolId}/${targetBalance.toFixed(6)}/${ptBalance.toFixed(
          6
        )}/${totalSupply.toFixed(6)}/${targetDelta.toFixed(6)}/${ptDelta.toFixed(6)}/${lpShareDelta.toFixed(
          6
        )}`
      : null,
    async () => {
      if (
        !series ||
        !pool ||
        !targetDelta ||
        !ptDelta ||
        !targetBalance ||
        !ptBalance ||
        !scale ||
        !totalSupply ||
        !lpShareDelta
      ) {
        return null;
      }
      return chainApi.calculateImpliedRate(
        pool,
        ptBalance.plus(ptDelta),
        targetBalance.plus(targetDelta),
        totalSupply.plus(lpShareDelta)
      );
    }
  );

  return {
    impliedRateBefore: targetBalance && ptBalance && totalSupply && scale && impliedRateBeforeResp,
    impliedRateAfter:
      targetBalance && ptBalance && totalSupply && scale && ptDelta && lpShareDelta && targetDelta
        ? impliedRateAfterResp
        : undefined,
    isValidating:
      poolLiquidityIsValidating ||
      totalSupplyIsValidating ||
      impliedRateBeforeIsValidating ||
      impliedRateAfterIsValidating,
    mutate: () => {
      mutatePoolLiquidity();
      mutateTotalSupply();
    },
  };
}

export function useDepositLiquidityPreview(
  pool: Pool & { autoRoller: AutoRoller },
  series: SeriesInitialized,
  assets: BigNumber
): ApiResponse<BigNumber, "shares"> {
  const key = `${pool.autoRoller.id}/deposit-liquidity/${assets.toFixed()}`;
  const response = useSWR(key, async () => {
    if (assets.isZero()) return new BigNumber(0);

    log.debug(
      "Calling `autoRoller.previewDeposit` with:",
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        assets: bnToEthers(assets, series.decimals).toString(),
      })
    );

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.id, "AutoRoller", true);
    const shares = await autoRollerContract.previewDeposit(bnToEthers(assets, series.decimals));

    log.debug(
      "`autoRoller.previewDeposit` returned:",
      JSON.stringify({
        shares,
      })
    );

    return ethersToBn(shares, series.decimals);
  });

  if (response.error) log.error(response.error);

  return {
    shares: response.data,
    ...response,
  };
}

export function useRedeemLiquidityPreview(
  pool: Pool & { autoRoller: AutoRoller },
  series: SeriesInitialized,
  shares: BigNumber
): ApiResponse<BigNumber, "assets"> {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);

  const key = `${pool.autoRoller.id}/redeem-liquidity/${shares.toFixed()}`;
  const response = useSWR(key, async () => {
    if (shares.isZero()) return new BigNumber(0);

    log.debug(
      "Calling `autoRoller.previewRedeem` with:",
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        shares: bnToEthers(shares, series.decimals).toString(),
      })
    );

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.id, "AutoRoller", true);
    const assets = await autoRollerContract.callStatic.redeem(
      bnToEthers(shares, series.decimals),
      userAddress,
      userAddress
    );

    log.debug(
      "`autoRoller.previewRedeem` returned:",
      JSON.stringify({
        assets,
      })
    );

    return ethersToBn(assets, series.decimals);
  });

  if (response.error) log.error(response.error);

  return {
    assets: response.data,
    ...response,
  };
}

export function useEjectLiquidityPreview(
  pool: Pool & { autoRoller: AutoRoller },
  series: SeriesInitialized,
  shares: BigNumber
) {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const isCooldown = series.maturity.isSame(UNSET_MATURITY_IN_SECONDS);

  // Don't attempt to callStatic if AR is on cooldown since eject will revert when not
  // in the active phase.
  const key = isCooldown ? null : `${pool.autoRoller.id}/eject-liquidity/${shares.toFixed()}`;
  const response = useSWR(key, async () => {
    if (shares.isZero())
      return {
        assets: new BigNumber(0),
        excessPTsOrYTs: new BigNumber(0),
        isExcessPTs: false,
      };

    log.debug(
      "Calling `autoRoller.eject` with:",
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        shares: bnToEthers(shares, series.decimals).toString(),
        receiver: userAddress,
        owner: userAddress,
      })
    );

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.id, "AutoRoller", true);
    const { assets, excessBal, isExcessPTs } = await autoRollerContract.callStatic.eject(
      bnToEthers(shares, series.decimals),
      userAddress,
      userAddress
    );
    const res = {
      assets: ethersToBn(assets, series.decimals),
      excessPTsOrYTs: ethersToBn(excessBal, series.decimals),
      isExcessPTs: !!isExcessPTs, // Converts to `boolean`.
    };

    log.debug(
      "`autoRoller.eject` returned:",
      JSON.stringify({
        assets: res.assets.toString(),
        excessPTsOrYTs: res.excessPTsOrYTs.toString(),
        isExcessPTs,
      })
    );

    return res;
  });

  if (response.error) log.error(response.error);

  return {
    assets: response.data?.assets,
    excessPTsOrYTs: response.data?.excessPTsOrYTs,
    isExcessPTs: response.data?.isExcessPTs,
    ...response,
  };
}

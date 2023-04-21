import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { SeriesWithPool, SeriesInitialized, Pool, SwapKind, Address } from "@/types/models";
import { TEN_SECONDS_MS, ONE_DAY_MS, BASE_PRECISION, MIN_YT_BUY_INPUT_AMOUNT } from "@/lib/constants";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { PoolLiquidity } from "@/lib/api/chain/pool";
import { useScale } from "./series";
import globalLog from "@/lib/logger";
import { useBalance, useTotalSupply } from "./wallet";
import { generatePermit } from "@/lib/permit2";
import { getBuyQuote, getSellQuote } from "@/lib/api/quotes";
import useAccountsStore from "@/stores/accounts";
import { isLeft } from "@/lib/either";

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

export function useTokenPrices(series?: SeriesWithPool) {
  const { price: ptPrice, error: priceError } = usePTPrice({ series, direction: SwapDirection.ToTarget });
  const { scale, error: scaleError } = useScale(series);

  const targetPerYT = scale && ptPrice && new BigNumber(1).minus(ptPrice.times(scale)).div(scale);
  return {
    targetPerPT: ptPrice,
    ptPerTarget: ptPrice && new BigNumber(1).div(ptPrice),
    targetPerYT,
    ytPerTarget: targetPerYT && new BigNumber(1).div(targetPerYT),
    error: priceError || scaleError,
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
      const space = await getContractByAddressAndAbi(series.pool.address, "Space");
      const targetPerPT = await chainApi.getTargetPerPT(space, series.pool);
      return direction === SwapDirection.ToTarget ? targetPerPT : new BigNumber(1).div(targetPerPT);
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
    async () => {
      if (!series) return new BigNumber(0);
      const [adapter, space] = await Promise.all([
        getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
        getContractByAddressAndAbi(series.pool.address, "Space"),
      ]);
      const [scale, targetPerPT] = await Promise.all([
        adapter.callStatic.scale().then((s) => ethersToBn(s, BASE_PRECISION)),
        chainApi.getTargetPerPT(space, series.pool),
      ]);

      const targetPerYT = new BigNumber(1).minus(targetPerPT.times(scale)).div(scale);
      return direction === SwapDirection.ToTarget ? targetPerYT : new BigNumber(1).div(targetPerYT);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    price: response.data,
    ...response,
  };
}

export function useSwapPTs(series: SeriesInitialized, ptAmount: BigNumber, userAddress?: Address) {
  const { signer } = useAccountsStore.getState();
  const key = userAddress ? `swapPTs/${series.adapter}/${ptAmount.toFixed()}/${userAddress}` : null;

  const response = useSWR(
    key,
    async () => {
      if (!series || ptAmount.isZero() || !signer) return null;

      const peripheryContract = await getContract("Periphery");
      const ptAmountIn = bnToEthers(ptAmount, series.decimals);

      const quoteEither = await getBuyQuote({
        seriesTokens: { underlying: series.underlying, target: series.target },
        buyToken: series.underlying,
        sellAmount: ptAmountIn.toString(),
      });

      const permit = await generatePermit({
        tokens: [series.pt],
        amount: ptAmountIn,
        spender: peripheryContract.address,
        signer,
      });

      const amt = await peripheryContract.callStatic.swapPTs(
        series.adapter,
        series.maturity.unix(),
        ptAmountIn,
        0,
        userAddress,
        permit,
        quoteEither.right
      );

      return ethersToBn(amt, series.decimals);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    underlyingOut: response.data,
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
        if (targetIn.lt(MIN_YT_BUY_INPUT_AMOUNT)) return { tokenOut: null, targetOut: null };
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

const DEFAULT_ADD_LIQUIDITY_PREVIEW = {
  targetAmount: new BigNumber(0),
  issuedYTsAmount: new BigNumber(0),
  totalLpShareAmount: undefined,
};

export function useAddLiquidityPreview(
  pool: Pool,
  series: SeriesInitialized,
  amount: BigNumber,
  inputToken: { address: string; decimals?: number | BigNumber },
  opts: { sellYTs: boolean },
  userAddress?: string
) {
  const { balance: lpShareBalance } = useBalance(pool.address, userAddress);
  const key = inputToken.decimals
    ? `${series.adapter}/${series.maturity.unix()}/add-liquidity/${amount.toFixed()}/${inputToken.address}`
    : null;
  const { signer } = useAccountsStore.getState();
  const response = useSWR(key, async () => {
    if (amount.isZero() || !signer) return DEFAULT_ADD_LIQUIDITY_PREVIEW;

    const peripheryContract = await getContract("Periphery", true);
    const amountIn = bnToEthers(amount, inputToken.decimals);

    const quoteEither = await getSellQuote({
      seriesTokens: { underlying: series.underlying, target: series.target },
      sellToken: inputToken.address,
      sellAmount: amountIn.toString(),
    });
    if (isLeft(quoteEither)) {
      log.warn(
        `Cannot preview periphery.callStatic.addLiquidity: Couldn't generate a quote. ${quoteEither.left}`
      );
      return DEFAULT_ADD_LIQUIDITY_PREVIEW;
    }
    const permit = await generatePermit({
      tokens: [inputToken.address],
      amount: amountIn,
      spender: peripheryContract.address,
      signer,
    });

    log.debug(
      "Calling `Periphery.callStatic.addLiquidity` with:",
      JSON.stringify({
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        amount: amountIn.toString(),
        minAccepted: 0,
        minBptOut: 0,
        mode: opts.sellYTs ? "sell yts" : "hodl yts",
        receiver: userAddress,
        permit,
        quote: quoteEither.right,
      })
    );

    const [targetAmount, issuedYTsAmount, lpShareAmount] = await peripheryContract.callStatic.addLiquidity(
      series.adapter,
      series.maturity.unix(),
      amountIn,
      0,
      0,
      opts.sellYTs ? 0 : 1,
      userAddress,
      permit,
      quoteEither.right
    );

    const res = {
      targetAmount: ethersToBn(targetAmount, series.decimals),
      issuedYTsAmount: ethersToBn(issuedYTsAmount, series.decimals),
      totalLpShareAmount: ethersToBn(lpShareAmount, pool.decimals),
    };

    log.debug(
      "`Periphery.callStatic.addLiquidity` returned:",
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
      // TODO: handle `removeLiquidity` when it returns a `zBal` (PT balance) as well,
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
        targetInSwapFee: new BigNumber(1).minus(ethersToBn(g1, BASE_PRECISION)),
        ptInSwapFee: ethersToBn(g2, BASE_PRECISION).minus(1),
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
      if (!series || !pool) return { targetBalance: new BigNumber(0), pTBalance: new BigNumber(0) };
      return chainApi.getPoolLiquidity(series, pool);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  const { targetBalance, pTBalance } = response.data ?? {};

  return {
    targetBalance,
    pTBalance,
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
    pTBalance,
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
      series && pool && targetBalance && pTBalance && totalSupply && scale
        ? `implied-rate/${pool.poolId}/${targetBalance.toFixed(6)}/${pTBalance.toFixed(
            6
          )}/${totalSupply.toFixed(6)}`
        : null,
      async () => {
        if (!series || !pool || !targetBalance || !pTBalance || !scale || !totalSupply) return null;
        return chainApi.calculateImpliedRate(pool, pTBalance, targetBalance, totalSupply);
      }
    );

  const { data: impliedRateAfterResp, isValidating: impliedRateAfterIsValidating } = useSWR<BigNumber | null>(
    series &&
      pool &&
      targetDelta &&
      ptDelta &&
      targetBalance &&
      pTBalance &&
      totalSupply &&
      scale &&
      lpShareDelta
      ? `implied-rate/${pool.poolId}/${targetBalance.toFixed(6)}/${pTBalance.toFixed(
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
        !pTBalance ||
        !scale ||
        !totalSupply ||
        !lpShareDelta
      ) {
        return null;
      }
      return chainApi.calculateImpliedRate(
        pool,
        pTBalance.plus(ptDelta),
        targetBalance.plus(targetDelta),
        totalSupply.plus(lpShareDelta)
      );
    }
  );

  return {
    impliedRateBefore: targetBalance && pTBalance && totalSupply && scale && impliedRateBeforeResp,
    impliedRateAfter:
      targetBalance && pTBalance && totalSupply && scale && ptDelta && lpShareDelta && targetDelta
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

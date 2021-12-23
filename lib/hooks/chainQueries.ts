import useSWR from "swr";
import { stringifyUrl } from "query-string";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { Account, Position, Rate, SeriesInitialized, Pool, LPShare, FixedRate } from "@/types/models";
import { findAddress, getContractByAddressAndAbi } from "@/lib/contracts";
import { SWRResponse } from "@/types/utils";
import { TEN_SECONDS_MS, ONE_DAY_MS, TICKER_REFRESH_RATE_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { getNetwork } from "@/lib/network";

const log = globalLog.getLogger("chainQueries.ts");

interface WalletBalanceResponse extends SWRResponse<{ [token: string]: BigNumber }> {
  balances: { [token: string]: BigNumber } | undefined;
}

export function useWalletBalances(tokens: string[], user?: string): WalletBalanceResponse {
  const response = useSWR(user ? `${user}/balance/${tokens.join(",")}` : null, () =>
    chainApi.getWalletBalance(tokens, user)
  );

  if (response.error) log.error(response.error);

  return {
    balances: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

type BalanceTuple = [BigNumber, BigNumber];

interface BalanceResponse extends SWRResponse<BalanceTuple> {
  balance?: BigNumber;
  decimals?: BigNumber;
}

export function useBalanceByName(tokenName?: string, user?: Account): BalanceResponse {
  const response = useSWR<BalanceTuple>(
    user && tokenName ? `${user}/balance/${tokenName}` : null,
    async () => {
      if (!tokenName) return [new BigNumber(0), new BigNumber(0)] as BalanceTuple;

      const tokenAddress = await findAddress(tokenName, getNetwork());
      return chainApi.getBalance(tokenAddress, user?.address);
    }
  );

  if (response.error) log.error(response.error);

  const [balance, decimals] = response.data ?? [];

  return {
    balance,
    decimals,
    isPending: !response.error && !response.data,
    ...response,
  };
}

export function useBalance(tokenAddress: string, user?: Account): BalanceResponse {
  const response = useSWR<BalanceTuple>(
    user && tokenAddress ? `${user}/balance/${tokenAddress}` : null,
    async () => chainApi.getBalance(tokenAddress, user?.address)
  );

  if (response.error) log.error(response.error);

  const [balance, decimals] = response.data ?? [];

  return {
    balance,
    decimals,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface TotalSupplyResponse extends SWRResponse<BigNumber> {
  totalSupply?: BigNumber;
}

export function useTotalSupply(tokenAddress: string): TotalSupplyResponse {
  const response = useSWR<BigNumber>(tokenAddress, async () => chainApi.getTotalSupply(tokenAddress));

  if (response.error) log.error(response.error);

  return {
    totalSupply: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface AllowanceResponse extends SWRResponse<[BigNumber, BigNumber]> {
  allowance?: BigNumber;
  decimals?: BigNumber;
}

export function useAllowance(tokenAddress: string, user?: Account): AllowanceResponse {
  const response = useSWR<[BigNumber, BigNumber]>(
    user ? `${tokenAddress}/allowance/${user?.address}` : null,
    async () => chainApi.getAllowance(user?.address || "", tokenAddress)
  );

  if (response.error) log.error(response.error);

  const [allowance, decimals] = response.data || [];

  return {
    allowance,
    decimals,
    isPending: !response.error && !response.data,
    ...response,
  };
}

export function useAllowanceByName(tokenName: string, user?: Account): AllowanceResponse {
  const response = useSWR<[BigNumber, BigNumber]>(
    user ? `${tokenName}/allowance/${user?.address}` : null,
    async () => {
      const tokenAddress = await findAddress(tokenName, getNetwork());
      return chainApi.getAllowance(user?.address || "", tokenAddress);
    }
  );

  if (response.error) log.error(response.error);

  const [allowance, decimals] = response.data || [];

  return {
    allowance,
    decimals,
    isPending: !response.error && !response.data,
    ...response,
  };
}

export enum SwapDirection {
  FromTarget,
  ToTarget,
}

type SpotPriceParams = {
  series: SeriesInitialized | undefined;
  direction: SwapDirection;
};

interface SpotPriceResponse extends SWRResponse<BigNumber> {
  price?: BigNumber;
}

export function useZeroPrice({ series, direction }: SpotPriceParams): SpotPriceResponse {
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
    isPending: !response.error && !response.data,
    ...response,
  };
}

export function useClaimPrice({ series, direction }: SpotPriceParams): SpotPriceResponse {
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
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface SeriesResponse extends SWRResponse<SeriesInitialized[]> {
  series?: SeriesInitialized[];
}

export function useSeries(opts: { onlyActive: boolean; target?: string }): SeriesResponse {
  const activeKey = opts.onlyActive ? `/active` : "/all";
  const key = opts.target ? `${opts.target}/series${activeKey}` : `series${activeKey}`;
  const response = useSWR<SeriesInitialized[]>(key, () => chainApi.getSeries(opts), {
    refreshInterval: ONE_DAY_MS,
  });

  if (response.error) log.error(response.error);

  return {
    series: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface RateRequestResponse extends SWRResponse<Rate> {
  rate?: Rate;
}

export function useRate(target: string | undefined): RateRequestResponse {
  const response = useSWR<Rate>(
    target
      ? stringifyUrl({
          url: `/api/v0.1/rates/${target}/latest`,
        })
      : null,
    { refreshInterval: TICKER_REFRESH_RATE_MS }
  );

  if (response.error) log.error(response.error);

  return {
    rate: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface PositionsResponse extends SWRResponse<Position[]> {
  positions?: Position[];
}

export function usePositions(account?: Account, target?: string): PositionsResponse {
  const key = account ? (target ? `${account.address}/positions/${target}` : `positions`) : null;
  const { series } = useSeries({ onlyActive: false, target });

  const response = useSWR<Position[]>(series && series.length > 0 ? key : null, async () => {
    if (!account || !series) return [];
    const pos: Position[][] = await Promise.all(
      series.map((series) => chainApi.getPositions(account, series))
    );
    return pos.flat();
  });

  if (response.error) log.error(response.error);

  return {
    positions: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface PoolPositionsResponse extends SWRResponse<LPShare[]> {
  positions?: LPShare[];
}

export function usePoolPositions(account?: Account): PoolPositionsResponse {
  const key = account ? `${account.address}/poolPositions` : null;
  const { series } = useSeries({ onlyActive: false });

  const response = useSWR<LPShare[]>(series && series.length > 0 ? key : null, () => {
    if (!account || !series) return [];
    return chainApi.getPoolPositions(account, series);
  });

  if (response.error) log.error(response.error);

  return {
    positions: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface PoolResponse extends SWRResponse<Pool> {
  pool?: Pool;
}

export function usePool(series: SeriesInitialized): PoolResponse {
  const response = useSWR<Pool>(`/${series.adapter}/${series.maturity.unix()}/pool`, () =>
    chainApi.getPool(series)
  );

  return {
    pool: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface PoolsResponse extends SWRResponse<Pool[]> {
  pools?: Pool[];
}

export function usePools(): PoolsResponse {
  const { series } = useSeries({ onlyActive: false });
  const response = useSWR<Pool[]>(
    series && series.length > 0 ? `pools` : null,
    async () => {
      if (!series) return [];
      return chainApi.getPools(series);
    },
    { refreshInterval: ONE_DAY_MS }
  );

  return {
    pools: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface IsSeriesSettledResponse extends SWRResponse<BigNumber> {
  isSettled?: boolean;
  scaleAtMaturity?: BigNumber;
}

export function useIsSeriesSettled(series: SeriesInitialized): IsSeriesSettledResponse {
  const response = useSWR<BigNumber>(
    series ? `/series/${series.adapter}/${series.maturity}/settledSeries` : null,
    async () => {
      if (!series) return new BigNumber(0);
      return chainApi.getSeriesMScale(series);
    }
  );

  return {
    isSettled: response.data && !response.data.isZero(),
    scaleAtMaturity: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface ScaleResponse extends SWRResponse<BigNumber> {
  scale?: BigNumber;
}

export function useScale(series: SeriesInitialized): ScaleResponse {
  const response = useSWR<BigNumber>(
    series ? `/series/${series.adapter}/${series.maturity}/scale` : null,
    () => {
      if (!series) return new BigNumber(0);
      return chainApi.getScale(series);
    }
  );

  return {
    scale: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface FixedRatesResponse extends SWRResponse<FixedRate[]> {
  rates?: FixedRate[];
}

export function useFixedRates(targetName?: string): FixedRatesResponse {
  const response = useSWR<FixedRate[]>(`fixed-rates/${targetName}`, async () => {
    const series = await chainApi.getSeries({ onlyActive: true, target: targetName });
    return Promise.all(
      series.map(async (series) => {
        const target = await getContractByAddressAndAbi(series.target, "Token");
        const name = targetName || (await target.name());
        const targetPerZero = await chainApi.getTargetPerZero(series);
        const scale = await chainApi.getScale(series);
        return {
          series,
          targetName: name,
          impliedRate: chainApi.getImpreciseImpliedRate(
            targetPerZero.times(scale),
            new BigNumber(1),
            series.maturity
          ),
        };
      })
    );
  });

  return {
    rates: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

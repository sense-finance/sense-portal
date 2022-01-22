import useSWR from "swr";
import BigNumber from "bignumber.js";

import { dayjs } from "@/lib/dayjs";
import { chainApi, backendApi } from "@/lib/api";
import { SupportedResolutions } from "@/lib/constants";
import { Account, Position, Rate, SeriesInitialized, Pool, FixedRate, Timeseries } from "@/types/models";
import { findAddress, getContractByAddressAndAbi } from "@/lib/contracts";
import { SWRResponse } from "@/types/utils";
import { TEN_SECONDS_MS, ONE_DAY_MS, TICKER_REFRESH_RATE_MS, FIVE_SECONDS_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { getNetwork } from "@/lib/network";

const log = globalLog.getLogger("chainQueries.ts");

interface WalletBalanceResponse extends SWRResponse<{ [token: string]: BigNumber }> {
  balances: { [token: string]: BigNumber } | undefined;
}

export function useWalletBalances(tokens: string[], user?: string): WalletBalanceResponse {
  const response = useSWR(
    user ? `${user}/balance/${tokens.join(",")}` : null,
    () => chainApi.getWalletBalance(tokens, user),
    { refreshInterval: TEN_SECONDS_MS }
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
    async () => chainApi.getAllowance(user?.address || "", tokenAddress),
    { refreshInterval: (data) => (data?.[0].isZero() ? FIVE_SECONDS_MS : 0) }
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

export function useActiveSeries(targetName?: string): SeriesResponse {
  const key = targetName ? `${targetName}/series` : `series`;
  const response = useSWR<SeriesInitialized[]>(key, () => chainApi.getActiveSeries(targetName), {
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

export function useRate(target: string): RateRequestResponse {
  const response = useSWR<Rate>(`/api/v0.1/rates/${target}/latest`, () => backendApi.getLatestRate(target), {
    refreshInterval: TICKER_REFRESH_RATE_MS,
  });

  if (response.error) log.error(response.error);

  return {
    rate: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface TimeseriesResponse extends SWRResponse<Timeseries | undefined> {
  timeseries?: Timeseries;
}

export function useTimeseries(
  ticker: string | undefined,
  from: dayjs.Dayjs,
  to: dayjs.Dayjs,
  resolution: SupportedResolutions
): TimeseriesResponse {
  const response = useSWR<Timeseries | undefined>(
    ticker ? `/timeseries/${ticker}/${from.toISOString()}/${to.toISOString()}` : null,
    () => {
      if (!ticker) return;
      return backendApi.getTimeseries(ticker, from, to, resolution);
    }
  );

  return {
    timeseries: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface PositionsResponse extends SWRResponse<Position[]> {
  positions?: Position[];
}

export function usePositions(account?: Account, targetName?: string): PositionsResponse {
  const key = account ? `${account.address}/positions/${targetName}` : null;

  const response = useSWR<Position[]>(key, async () => {
    if (!account) return [];
    return chainApi.getAllPositions(account, targetName);
  });

  if (response.error) log.error(response.error);

  return {
    positions: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface PoolsResponse extends SWRResponse<Pool[]> {
  pools?: Pool[];
}

export function usePools(): PoolsResponse {
  const response = useSWR<Pool[]>(`pools`, () => chainApi.getPools(), { refreshInterval: ONE_DAY_MS });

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
  const { series } = useActiveSeries(targetName);

  const shouldFetchRates = series !== undefined;
  const response = useSWR<FixedRate[]>(
    shouldFetchRates ? `fixed-rates${targetName ? `/${targetName}` : ""}` : null,
    () =>
      Promise.all(
        (series as SeriesInitialized[]).map(async (series) => {
          const [targetPerZero, scale, target] = await Promise.all([
            chainApi.getTargetPerZero(series),
            chainApi.getScale(series),
            getContractByAddressAndAbi(series.target, "Token"),
          ]);
          const name = targetName || (await target.name());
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
      )
  );

  return {
    rates: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}

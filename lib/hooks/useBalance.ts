import useSWR from "swr";

import { chainApi } from "@/lib/api";

type BalanceRequestResult = {
  balance: string | undefined;
  isPending: boolean;
  isError: boolean;
};

export default function useBalance(symbol: string, user?: string): BalanceRequestResult {
  const { data, error } = useSWR(user ? `${symbol}/balance/${user}` : null, () =>
    chainApi.getBalance(symbol, user)
  );

  return {
    balance: data,
    isPending: !error && !data,
    isError: error,
  };
}

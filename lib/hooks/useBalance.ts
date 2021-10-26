import useSWR from "swr";

import { chainApi } from "@/lib/api";

type BalanceRequestResult = {
  balance: string | undefined;
  isPending: boolean;
  isError: boolean;
};

export default function useBalance(token: string, user?: string): BalanceRequestResult {
  const { data, error } = useSWR(user ? `${token}/balance/${user}` : null, () =>
    chainApi.getBalance(token, user)
  );

  return {
    balance: data,
    isPending: !error && !data,
    isError: error,
  };
}

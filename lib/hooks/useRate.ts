import useSWR from "swr";

import Rate from "@/types/rate";
import { stringifyUrl } from "query-string";
import { useRouter } from "next/router";

type RateRequestResult = {
  rate?: Rate;
  isPending: boolean;
  isError: boolean;
};

export default function useRate(): RateRequestResult {
  const router = useRouter();
  const ticker = router.query.ticker;
  const network = router.query?.network ?? "eth-mainnet";

  const { data, error } = useSWR<Rate>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/latest`,
          query: { network },
        })
      : null,
    { refreshInterval: 1000 }
  );

  return {
    rate: data,
    isPending: !error && !data,
    isError: error,
  };
}

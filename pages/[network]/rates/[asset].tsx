/** @jsxImportSource theme-ui */
import { Box, Flex, Heading, Text, jsx } from "theme-ui";
import { useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import useSwr, { mutate, cache } from "swr";

import PrimaryLayout from "../../../components/Layouts/Primary";
import TVPreviewChart from "../../../components/rates/TVPreviewChart";
import TickerSearch from "../../../components/rates/TickerSearch";
import { fadeIn } from "../../../lib/keyframes";
import { getNetwork } from "../../../lib/network";

const palette = ["#FF6B00", "#13DA9E", "#7142F9", "#FB2F2F"];

export default function Asset() {
  const {
    query: { asset },
  } = useRouter();

  const [compareList, setCompareList] = useState<string[]>([]);
  const { data, error } = useSwr(`/api/hourly/${asset}?network=${getNetwork()}`);
  const { data: d } = useSWRList(
    compareList.map((ticker) => `/api/hourly/${ticker}?network=${getNetwork()}`),
    (key) => fetch(key).then((resp) => resp.json())
  );

  return (
    <PrimaryLayout closeHref={`/${getNetwork()}/rates`}>
      <Head>
        <title>Rates</title>
      </Head>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Flex>
          <Heading as="h4" sx={{ fontWeight: 300 }}>
            {asset}
          </Heading>
        </Flex>
        <Flex sx={{ flexDirection: "column", mt: 3 }}>
          <Flex sx={{ mb: 3 }}>
            <Text>Compare to </Text>
            <TickerSearch
              onSelect={(ticker) => setCompareList(compareList.concat(ticker))}
              filterList={compareList.concat(asset)}
            />
          </Flex>
          <Flex>{JSON.stringify(compareList)}</Flex>
        </Flex>
        <Box sx={{ width: "100%", mb: 4 }}>
          {data ? (
            <TVPreviewChart
              data={data}
              asset={asset as string}
              palette={palette}
              comparators={
                d
                  ? d.reduce((prev, curr, index) => {
                      prev[compareList[index]] = curr;
                      return prev;
                    }, {})
                  : {}
              }
            />
          ) : (
            "LOADING"
          )}
        </Box>
      </Box>
    </PrimaryLayout>
  );
}

export function useSWRList(queryList, queryFn) {
  const mutations = queryList.map((queryKey) => () => {
    const cachedResult = cache.get(queryKey);

    if (cachedResult) {
      return cachedResult;
    }

    return (
      mutate(queryKey, () => queryFn(queryKey))
        // The error has been save in cache base on key
        // so the error was handled individually
        .catch((e) => ({
          error: e,
          key: queryKey,
        }))
    );
  });

  return useSwr(queryList, () => Promise.all(mutations.map((v) => v())));
}

/** @jsxImportSource theme-ui */
import { Box, Text, Button, Flex, Card, jsx } from 'theme-ui';
import Link from 'next/link';
import Head from 'next/head';
import { useMemo } from 'react';
import useSwr from 'swr';
import { Stack } from 'raam';
import ParentSize from '@visx/responsive/lib/components/ParentSize';

import { fadeIn } from '../../lib/keyframes';
import PrimaryLayout from '../../components/layouts/Primary';
import PreviewChart from '../../components/rates/PreviewChart';
import TVPreviewChart from '../../components/rates/TVPreviewChart';
import { getNetwork } from '../../lib/network';

export default function Rates() {
  const { data, error } = useSwr('/api/hourly-all');

  const loaded = !!data;
  const tickers: string[] | undefined = useMemo(
    () => (loaded ? ([...new Set(data.map((d) => d.ticker))] as string[]) : undefined),
    [loaded]
  );

  return (
    <PrimaryLayout>
      <Head>
        <title>Invest</title>
      </Head>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Text variant="faded" sx={{ fontStyle: 'oblique' }}>
          Charting the universe of yields in DeFi
        </Text>
        <Card
          sx={{
            mt: 4,
            width: 304,
            // height: 264,
            p: [3, 3],
            borderRadius: 'medium',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
          }}
        >
          {/* {data ? ( */}
          <Box>
            <Flex sx={{ justifyContent: 'center', fontSize: 3, mb: 2 }}>
              <Text sx={{ fontWeight: 'semiBold' }}>
                Compound
                {/* {data[0].ticker} */}
              </Text>
            </Flex>
            <Flex sx={{ width: '100%', flexDirection: 'column' }}>
              {tickers
                ? tickers.map((ticker) => (
                    <Link href={`/${getNetwork()}/rates/${ticker}`} key={ticker}>
                      <Box
                        sx={{
                          borderRadius: 'medium',
                          width: '100%',
                          p: 2,
                          transition: 'background 0.15s ease',
                          cursor: 'pointer',
                          '&:hover': {
                            bg: 'muted',
                          },
                        }}
                      >
                        <Text>{ticker}</Text>
                      </Box>
                    </Link>
                  ))
                : 'LOADING'}
            </Flex>
          </Box>
          {/* ) : (
            "Loading"
          )} */}
        </Card>
      </Box>
    </PrimaryLayout>
  );
}

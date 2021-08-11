/** @jsxImportSource theme-ui */
import { Box, Flex, Heading, jsx } from 'theme-ui';
import Head from 'next/head';
import { useRouter } from 'next/router';
import useSwr from 'swr';

import PrimaryLayout from '../../../components/layouts/Primary';
import TVPreviewChart from '../../../components/rates/TVPreviewChart';
import { fadeIn } from '../../../lib/keyframes';
import { getNetwork } from '../../../lib/network';

export default function Asset() {
  const {
    query: { asset },
  } = useRouter();

  const { data, error } = useSwr(`/api/full-data?network=${'sadfds'}&asset=${asset}`);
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
        <Box sx={{ width: '100%', mb: 4 }}>
          {data ? (
            <TVPreviewChart data={data.filter((d) => d.ticker === asset)} asset={asset as string} />
          ) : (
            'LOADING'
          )}
        </Box>
      </Box>
    </PrimaryLayout>
  );
}

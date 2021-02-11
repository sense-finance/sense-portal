/** @jsx jsx */
import { Box, Text, jsx } from 'theme-ui';
import Head from 'next/head';

import { fadeIn } from '../lib/keyframes';
import PrimaryLayout from '../components/Layouts/Primary';

export default function Pool() {
  return (
    <PrimaryLayout sx={{ maxWidth: [null, null, null, 'page', 'dashboard'] }}>
      <Head>
        <title>Pool</title>
      </Head>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <h1>Provide Liquidity</h1>
        <Text sx={{ color: 'onBackground', fontWeight: 'semiBold' }}>
          Make fees on your yield-bearing assets by providing liquidity for
          Zeros and Claims.
        </Text>
      </Box>
    </PrimaryLayout>
  );
}

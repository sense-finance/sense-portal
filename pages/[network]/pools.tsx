/** @jsx jsx */
import { Box, Text, Styled, jsx } from 'theme-ui';
import Head from 'next/head';

import { fadeIn } from '../../lib/keyframes';
import PrimaryLayout from '../../components/layouts/Primary';

export default function Pool() {
  return (
    <PrimaryLayout sx={{ maxWidth: [null, null, null, 'page', 'dashboard'] }}>
      <Head>
        <title>Pool</title>
      </Head>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Styled.h2>Provide Liquidity</Styled.h2>
        <Text variant="faded">
          Make fees on your yield-bearing assets by providing liquidity for Zeros and Claims.
        </Text>
      </Box>
    </PrimaryLayout>
  );
}

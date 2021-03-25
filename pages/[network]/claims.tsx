/** @jsx jsx */
import { Box, Text, Styled, jsx } from 'theme-ui';
import Head from 'next/head';

import { fadeIn } from '../../lib/keyframes';
import PrimaryLayout from '../../components/layouts/Primary';

export default function Claims() {
  return (
    <PrimaryLayout sx={{ maxWidth: [null, null, null, 'page', 'dashboard'] }}>
      <Head>
        <title>Claims</title>
      </Head>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Styled.h2>Leveraged Rates</Styled.h2>
        <Text variant="faded">Get one-click leverage on DeFi interest rates.</Text>
      </Box>
    </PrimaryLayout>
  );
}

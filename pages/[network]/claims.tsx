/** @jsxImportSource theme-ui */
import { Box, Text, Themed, jsx } from 'theme-ui';
import Head from 'next/head';

import { fadeIn } from '../../lib/keyframes';

export default function Claims() {
  return (
    <div>
      <Head>
        <title>Invest</title>
      </Head>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Text variant="faded" sx={{ fontStyle: 'oblique' }}>
          Go long or short DeFi rates
        </Text>
      </Box>
    </div>
  );
}

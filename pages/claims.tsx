import { Box, Text, jsx } from 'theme-ui';
import Head from 'next/head';
import { useRouter } from 'next/router';

import { fadeIn } from '../lib/keyframes';
import PrimaryLayout from '../components/layouts/Primary';

export default function Claims() {
  const {
    query: { position },
  } = useRouter();

  return (
    <PrimaryLayout sx={{ maxWidth: [null, null, null, 'page', 'dashboard'] }}>
      <Head>
        <title>Claims</title>
      </Head>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <h1>Leveraged Rates</h1>
        <Text sx={{ color: 'onBackground', fontWeight: 'semiBold' }}>
          Get one-click leverage on DeFi interest rates.
        </Text>
      </Box>
    </PrimaryLayout>
  );
}

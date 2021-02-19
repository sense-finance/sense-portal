/** @jsx jsx */
import { Box, Text, Card, Flex, Heading, jsx } from 'theme-ui';
import { useState } from 'react';
import Head from 'next/head';
import { Stack } from 'raam';

import Table from '../components/zeros/Table';
import { fadeIn } from '../lib/keyframes';
import Cart from '../components/zeros/Cart';
import SidebarLayout from '../components/Layouts/Sidebar';
import PrimaryLayout from '../components/Layouts/Primary';
import useZerosStore from '../stores/zeros';

export default function Zeros() {
  const [selectedStateSlug, setSelectedStateSlug] = useState(null);

  const [availableZeros, tableScrollPosition, selectedZero] = useZerosStore(
    (state) => [
      state.availableZeros,
      state.scrollPosition,
      {
        set: state.setSelectedZero,
        clear: state.clearSelectedZero,
        value: state.selectedZero,
      },
    ]
  );

  const zeroAssetGroup = availableZeros.filter(
    (zero) => zero.asset === selectedZero.value?.asset
  );

  return (
    <PrimaryLayout
      fade={false}
      sx={{ maxWidth: [null, null, null, 'page', 'dashboard'] }}
    >
      <Head>
        <title>Zeros</title>
      </Head>
      <SidebarLayout
        sx={{ pb: 3 }}
        sticky
        sidebar={
          <Stack>
            <Cart
              selectedZero={selectedZero.value}
              zeroAssetGroup={zeroAssetGroup}
              sx={{ mb: 3 }}
            />
            <Flex sx={{ flexDirection: 'column' }}>
              <Heading as="h2">Your Positions</Heading>
            </Flex>
          </Stack>
        }
      >
        <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
          <Box sx={{ mb: 4 }}>
            <h1>Earn a Fixed Rate</h1>
            <Text sx={{ color: 'onBackground', fontWeight: 'semiBold' }}>
              Earn a fixed interest rate on your money with{' '}
              <strong>no risk of insolvency</strong>. Get settled in your target
              target asset at expiration.
            </Text>
          </Box>
          <Card>
            <Table
              data={availableZeros}
              selectedZero={selectedZero.value}
              onSelect={(zero) => {
                if (selectedZero.value?.slug === zero.slug)
                  selectedZero.clear();
                else selectedZero.set(zero);
              }}
            />
          </Card>
        </Box>
      </SidebarLayout>
    </PrimaryLayout>
  );
}

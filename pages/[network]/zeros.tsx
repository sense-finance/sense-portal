/** @jsxImportSource theme-ui */
import { Box, Text, Card, Flex, Heading, Themed, jsx } from 'theme-ui';
import { useState } from 'react';
import Head from 'next/head';
import groupBy from 'lodash/groupBy';
import { Stack } from 'raam';

import AssetCard from '../../components/zeros/AssetCard';
import Icon from '../../components/Icon';
import Table from '../../components/zeros/Table';
import { fadeIn } from '../../lib/keyframes';
import Cart from '../../components/zeros/Cart';
import SidebarLayout from '../../components/Layouts/Sidebar';
import PrimaryLayout from '../../components/Layouts/Primary';
import useZerosStore from '../../stores/zeros';

export default function Zeros() {
  const [availableZeros, selectedZero] = useZerosStore((state) => [
    state.availableZeros,
    {
      set: state.setSelectedZero,
      clear: state.clearSelectedZero,
      value: state.selectedZero,
    },
  ]);

  const assets = groupBy(availableZeros, 'asset');

  const zeroAssetGroup = availableZeros.filter((zero) => zero.asset === selectedZero.value?.asset);

  const [isOpen, setIsOpen] = useState(false);

  return (
    <PrimaryLayout>
      <Head>
        <title>Zeros</title>
      </Head>
      {/* <SidebarLayout
        sx={{ pb: 3 }}
        sticky
        sidebar={
          <Stack>
            <Cart selectedZero={selectedZero.value} zeroAssetGroup={zeroAssetGroup} sx={{ mb: 3 }} />
            <Flex sx={{ flexDirection: 'column' }}>
              <Themed.h3>Your Positions</Themed.h3>
            </Flex>
          </Stack>
        }
      > */}
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Box sx={{ mb: 4 }}>
          {/* <Themed.h2>Earn a Fixed Rate</Themed.h2> */}
          <Text variant="faded" sx={{ fontStyle: 'oblique' }}>
            Earn a fixed interest rate
          </Text>
        </Box>
        <Stack>
          {Object.entries(assets).map(([name, zeros], i) => (
            <AssetCard name={name} zeros={zeros} key={i} />
          ))}
        </Stack>

        {/* <Card>
          <Table
            data={availableZeros}
            selectedZero={selectedZero.value}
            onSelect={(zero) => {
              if (selectedZero.value?.slug === zero.slug) selectedZero.clear();
              else selectedZero.set(zero);
            }}
          />
        </Card> */}
      </Box>
      {/* </SidebarLayout> */}
    </PrimaryLayout>
  );
}

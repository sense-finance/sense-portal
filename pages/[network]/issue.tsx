/** @jsxImportSource theme-ui */
import { Box, Text, Button, Flex, Card, jsx } from 'theme-ui';
import Head from 'next/head';
import groupBy from 'lodash/groupBy';
import { Wrap } from 'raam';

import Icon from '../../components/Icon';
import { fadeIn } from '../../lib/keyframes';
import PrimaryLayout from '../../components/Layouts/Primary';
import useZerosStore from '../../stores/zeros';

const pools = [
  {
    asset0: 'zaDai(07/01/21)',
    asset1: 'aDai',
  },
  {
    asset0: 'zcDai(12/01/21)',
    asset1: 'cDai',
  },
];

export default function Pool() {
  const [availableZeros, selectedZero] = useZerosStore((state) => [
    state.availableZeros,
    {
      set: state.setSelectedZero,
      clear: state.clearSelectedZero,
      value: state.selectedZero,
    },
  ]);

  const assets = groupBy(availableZeros, 'asset');

  return (
    <PrimaryLayout>
      <Head>
        <title>Issue</title>
      </Head>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Text variant="faded" sx={{ fontStyle: 'oblique' }}>
          Make fees on your yield-bearing assets
        </Text>
        <Box sx={{ mt: 5 }}>
          <Wrap>
            {pools.map((pool, i) => (
              <Card
                sx={{
                  width: 304,
                  height: 264,
                  p: [3, 3],
                  borderRadius: 'medium',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
                key={i}
              >
                <Flex sx={{ justifyContent: 'center', fontSize: 3 }}>
                  <Text sx={{ fontWeight: 'semiBold' }}>
                    {pool.asset0}-{pool.asset1}
                  </Text>
                </Flex>
                <Flex sx={{ justifyContent: 'center' }}>
                  {Array.from(Array(3)).map((_, i) => (
                    <Icon name={pool.asset1} size={5} sx={{ mr: '-20px' }} key={i} />
                  ))}
                </Flex>
                <Flex sx={{ justifyContent: 'space-between' }}>
                  <Button sx={{ width: '100%', mr: 2 }}>Issue</Button>
                  <Button sx={{ width: '100%', ml: 2 }}>Pool</Button>
                </Flex>
              </Card>
            ))}
          </Wrap>
        </Box>
      </Box>
    </PrimaryLayout>
  );
}

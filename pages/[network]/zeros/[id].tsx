/** @jsxImportSource theme-ui */
import { Box, Text, Themed, Flex, Grid, Card, Heading, jsx } from 'theme-ui';
import Head from 'next/head';
import { useRouter } from 'next/router';
import groupBy from 'lodash/groupBy';
import { format } from 'date-fns';
import { Wrap } from 'raam';

import useZerosStore from '../../../stores/zeros';
import { fadeIn } from '../../../lib/keyframes';

import PrimaryLayout from '../../../components/Layouts/Primary';
import Cart from '../../../components/zeros/Cart';
import OhNo from '../../../components/OhNo';
import HistoricalRate from '../../../components/zeros/HistoricalRate';

export default function Zero() {
  const {
    query: { id },
  } = useRouter();

  const availableZeros = useZerosStore((state) => state.availableZeros);

  const zero = availableZeros.find((zero) => zero.slug === id);
  const assets = groupBy(availableZeros, 'asset');

  return zero ? (
    <PrimaryLayout>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Grid columns="1fr 300px">
          <Flex sx={{ flexDirection: 'column', pr: 5 }}>
            <Text variant="faded" sx={{ mb: 4, fontStyle: 'oblique' }}>
              Buy z{zero.asset}, get settled one-to-one in the underlying at maturity
            </Text>
            <Wrap sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
              <Heading>{zero.asset}</Heading>
              <Flex>
                <Card sx={{ mr: 5 }}>
                  <Flex sx={{ flexDirection: 'column' }}>
                    <Text variant="caps" sx={{ mb: 2 }}>
                      Maturity
                    </Text>
                    <Text>
                      <time dateTime={zero.expiration.toLocaleDateString()} sx={{ fontWeight: 'semiBold' }}>
                        {format(new Date(zero.expiration), 'LLLL d, yyyy')}
                      </time>
                    </Text>
                  </Flex>
                </Card>
                <Card>
                  <Flex sx={{ flexDirection: 'column' }}>
                    <Text variant="caps" sx={{ mb: 2 }}>
                      implied APY
                    </Text>
                    <Text sx={{ fontWeight: 'semiBold' }}>{zero.apy}%</Text>
                  </Flex>
                </Card>
              </Flex>
            </Wrap>

            <Box sx={{ width: '100%', mt: 3 }}>
              <Text variant="caps">Historical Rates</Text>
              <HistoricalRate sx={{ mt: 4 }} />
            </Box>
          </Flex>
          {/* @ts-ignore */}
          <Cart zero={zero} zeroAssetGroup={assets[zero.asset]} sx={{ mb: 3 }} />
        </Grid>
      </Box>
    </PrimaryLayout>
  ) : (
    <PrimaryLayout>
      <Box sx={{ width: 7 }}>
        <OhNo />
      </Box>
    </PrimaryLayout>
  );
}

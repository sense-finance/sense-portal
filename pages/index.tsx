/** @jsx jsx */
// import { GetStaticProps } from "next";
import { useState, useEffect } from 'react';
// import Link from "next/link";
import { Stack } from 'raam';
import {
  Flex,
  Text,
  Box,
  // Divider,
  // Link as ExternalLink,
  Card,
  Button,
  jsx,
} from 'theme-ui';
import {
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  useTabsContext,
} from '@reach/tabs';
import { format } from 'date-fns';

import useAccountsStore from '../stores/accounts';
import useZerosStore from '../stores/zeros';
import TokenInput from '../components/TokenInput';
import { fadeIn } from '../lib/keyframes';
import AccountSelect from '../components/header/AccountSelect';
import PrimaryLayout from '../components/Layouts/Primary';
import SidebarLayout from '../components/Layouts/Sidebar';
import PoolsTable from '../components/PoolsTable';
import ClaimsTable from '../components/ClaimsTable';
import ZerosTable from '../components/ZerosTable';
import Zero from '../types/zero';

type Pages = 'zeros' | 'claims' | 'pools';

function CustomTab({
  index,
  setPage,
  ...props
}: React.PropsWithChildren<{
  index: number;
  setPage: (page: Pages) => void;
}>) {
  const { selectedIndex } = useTabsContext();

  useEffect(() => {
    switch (selectedIndex) {
      case 0:
        setPage('zeros');
        break;
      case 1:
        setPage('claims');
        break;
      case 2:
        setPage('pools');
        break;
      default:
        throw new Error('Unexpected tab index');
    }
  }, [selectedIndex]);

  return (
    <Tab
      sx={{
        color: selectedIndex === index ? 'accent' : 'text',
        borderBottom: 'none',
      }}
      {...props}
    />
  );
}

const zeros = [
  {
    asset: 'aDai',
    expiration: new Date('February 19 2021'),
    apy: 4.55,
    twoPctDepth: 88293,
  },
  {
    asset: 'cDai',
    expiration: new Date('March 19 2021'),
    apy: 4.55,
    twoPctDepth: 88293,
  },
];

// const claims = [
//   { asset: "aDai", expiration: new Date("February 19 2021") },
//   { asset: "cDai", expiration: new Date("March 19 2021") },
// ];

// const pools = [
//   { asset: "aDai", expiration: new Date("February 19 2021") },
//   { asset: "cDai", expiration: new Date("March 19 2021") },
// ];

const checkoutWidget = {
  zeros: ({ zero }: { zero: Zero | null }) =>
    zero ? (
      <Box sx={{ px: 3 }}>
        <h3 sx={{ textAlign: 'center' }}>
          {zero.asset} Zero expiring{' '}
          <time dateTime={zero.expiration.toLocaleDateString()}>
            {format(zero.expiration, 'LLLL d, yyyy')}
          </time>
        </h3>
        <Box>
          <TokenInput
            onChange={console.log}
            placeholder={`0.00 ${zero.asset}`}
          />
        </Box>
        <Stack gap={2} sx={{ mt: 2 }}>
          <Text>Recieve 3.99 zcDai</Text>
          <Text>Implied fixed interest rate of 3.78%</Text>
          <Text>Slippage 9.8%</Text>
          <Flex sx={{ justifyContent: 'center' }}>
            <Button sx={{ width: 7 }}>Submit</Button>
          </Flex>
        </Stack>
      </Box>
    ) : (
      <Box sx={{ textAlign: 'center' }}>
        <Text>Selected fixed rate will appear here</Text>
      </Box>
    ),

  claims: ({ claim }) =>
    claim ? (
      <Box>
        <h3>
          {claim.asset} Claim expiring{' '}
          <time dateTime={claim.expiration.toLocaleDateString()}>
            {format(claim.expiration, 'LLLL d, yyyy')}
          </time>
        </h3>
        <Box>
          <TokenInput
            onChange={console.log}
            placeholder={`0.00 ${claim.asset}`}
          />
        </Box>

        <Button>Submit</Button>
      </Box>
    ) : (
      <Box sx={{ textAlign: 'center' }}>
        <Text>Selected fixed rate will appear here</Text>
      </Box>
    ),

  pools: ({ pool }) =>
    pool ? (
      <Box>
        <h3>selected pool</h3>

        <Button>Submit</Button>
      </Box>
    ) : (
      <Box sx={{ textAlign: 'center' }}>
        <Text>Selected pool will appear here</Text>
      </Box>
    ),
};

export default function Home(): React.ReactNode {
  const [page, setPage] = useState<Pages>('zeros');
  const account = useAccountsStore((state) => state.currentAccount);
  const [zeroInCart, addZeroToCart] = useZerosStore((state) => [
    state.zeroInCart,
    state.addToCart,
  ]);

  return (
    <PrimaryLayout home>
      <SidebarLayout
        sidebar={
          <Stack>
            <section>
              <Stack gap={4}>
                <Card
                  variant="compact"
                  sx={{
                    boxShadow: 'rgba(0, 0, 0, 0.1) 0px 4px 12px',
                    height: 'checkout',
                  }}
                >
                  {checkoutWidget[page]({
                    zero: zeroInCart,
                    claim: null,
                    pool: null,
                  })}
                </Card>
              </Stack>
            </section>

            <section sx={{ width: 8, mx: 'auto', mt: 5 }}>
              <Stack gap={3} sx={{ alignItems: 'center' }}>
                <Box>
                  <Text>Your Positions</Text>
                </Box>
                <Box>
                  {account?.address ? (
                    <Stack gap={1}>
                      <Flex>
                        <Text sx={{ fontStyle: 'oblique' }}>
                          You don&apost yet have any open positions
                        </Text>
                      </Flex>
                    </Stack>
                  ) : (
                    <AccountSelect />
                  )}
                </Box>
              </Stack>
            </section>
          </Stack>
        }
        sticky={true}
      >
        <Tabs>
          <TabList
            sx={{
              bg: 'background',
              mb: 2,
              ml: '-0.25em',
              justifyContent: 'center',
            }}
          >
            <CustomTab index={0} setPage={setPage}>
              Fixed Income
            </CustomTab>
            <CustomTab index={1} setPage={setPage}>
              Rate Speculation
            </CustomTab>
            <CustomTab index={2} setPage={setPage}>
              Provide Liquidity
            </CustomTab>
          </TabList>

          <TabPanels sx={{ mt: 4 }}>
            <TabPanel sx={{ animation: `${fadeIn} 350ms ease` }}>
              <ZerosTable
                onSelect={(zero) => addZeroToCart(zero)}
                zeros={zeros}
              />
            </TabPanel>
            <TabPanel sx={{ animation: `${fadeIn} 350ms ease` }}>
              <ClaimsTable
                onSelect={(zero) => addZeroToCart(zero)}
                zeros={zeros}
              />
            </TabPanel>
            <TabPanel sx={{ animation: `${fadeIn} 350ms ease` }}>
              <PoolsTable
                onSelect={(zero) => addZeroToCart(zero)}
                zeros={zeros}
              />
            </TabPanel>
          </TabPanels>
        </Tabs>
      </SidebarLayout>
    </PrimaryLayout>
  );
}

// export const getStaticProps: GetStaticProps = async () => {
//   const allPostsData = getSortedPostsData();

//   return {
//     props: {
//       allPostsData,
//     },
//   };
// };

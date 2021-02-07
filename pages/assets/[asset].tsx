/** @jsx jsx */
import {
  Button,
  Card,
  Box,
  Link as InternalLink,
  Text,
  Flex,
  jsx,
} from 'theme-ui';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { Stack, Inline } from 'raam';
import { GetStaticProps, GetStaticPaths } from 'next';
import {
  Listbox,
  ListboxInput,
  ListboxButton,
  ListboxPopover,
  ListboxList,
  ListboxOption,
} from '@reach/listbox';
import {
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  useTabsContext,
} from '@reach/tabs';
import { format } from 'date-fns';

import { SupportedAssets } from '../../lib/constants';
import { getAllPostIds, getPostData } from '../../lib/posts';
import PrimaryLayout from '../../components/Layouts/Primary';
import SidebarLayout from '../../components/Layouts/Sidebar';
import TokenInput from '../../components/TokenInput';

const expirations = [
  new Date('February 19 2021'),
  new Date('March 19 2021'),
  new Date('September 17 2021'),
  new Date('December 17 2021'),
];

const DynamicTVChart = dynamic(() => import('../../components/TVChart'), {
  ssr: false,
});

function BuySellTab({ index, setIsBuy, ...props }) {
  const { selectedIndex } = useTabsContext();

  useEffect(() => {
    setIsBuy(selectedIndex === 0);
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

function Sidebar({ asset, ...props }) {
  const [isBuy, setIsBuy] = useState(true);

  return (
    <Stack gap={4} {...props}>
      <Card variant="compact">
        <Tabs>
          <TabList sx={{ bg: 'background', mb: 2, ml: '-0.25em' }}>
            <BuySellTab index={0} setIsBuy={setIsBuy}>
              Buy
            </BuySellTab>
            <BuySellTab index={1} setIsBuy={setIsBuy}>
              Sell
            </BuySellTab>
          </TabList>
          <Flex sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>Fixed Rates</h4>
            <div>
              <Listbox aria-labelledby={`${asset} exp`}>
                <ListboxOption value="default">
                  Expiring{' '}
                  <time dateTime={expirations[0].toLocaleDateString()}>
                    {format(expirations[0], 'LLLL d, yyyy')}
                  </time>
                </ListboxOption>
                {expirations.slice(1).map((expiration) => (
                  <ListboxOption
                    value={expiration.toLocaleDateString()}
                    key={expiration.toLocaleDateString()}
                  >
                    Expiring{' '}
                    <time dateTime={expiration.toLocaleDateString()}>
                      {format(expiration, 'LLLL d, yyyy')}
                    </time>
                  </ListboxOption>
                ))}
              </Listbox>
            </div>
          </Flex>

          <TabPanels>
            <TabPanel>
              <Stack sx={{ my: 3 }}>
                <Box>
                  <TokenInput
                    onChange={console.log}
                    placeholder={`0.00 ${asset}`}
                  />
                </Box>
                <Text>Recieve 3.99 zcDai</Text>
                <Text>Implied fixed interest rate of 3.78%</Text>
                <Text>Slippage 9.8%</Text>
              </Stack>
            </TabPanel>
            <TabPanel>
              <Stack sx={{ my: 3 }}>
                <Box>
                  <TokenInput
                    onChange={console.log}
                    placeholder={`0.00 z${asset}`}
                  />
                </Box>
                <Text>Recieve 55 cDai</Text>
                <Text>Slippage 2.8%</Text>
              </Stack>
            </TabPanel>
          </TabPanels>
          <Button>Submit</Button>
        </Tabs>
      </Card>
      <Stack>
        <Box sx={{ textAlign: 'center' }}>
          <Link href={`/assets/${asset}/issue`}>
            <InternalLink
              href={`/assets/${asset}/issue`}
              variant="underline"
              sx={{ width: 7, border: '1px solid', borderColor: 'muted', p: 3 }}
            >
              <Text>Issue</Text>
            </InternalLink>
          </Link>
        </Box>

        <Box sx={{ textAlign: 'center' }}>
          <Link href={`/assets/${asset}/claims`}>
            <InternalLink
              href={`/assets/${asset}/claims`}
              variant="underline"
              sx={{ width: 7, border: '1px solid', borderColor: 'muted', p: 3 }}
            >
              <Text>Trade Claims</Text>
            </InternalLink>
          </Link>
        </Box>
      </Stack>
    </Stack>
  );
}

export default function Asset({
  postData,
}: {
  postData: {
    title: string;
    date: string;
    contentHtml: string;
  };
}) {
  const {
    query: { asset },
  } = useRouter();

  return (
    <PrimaryLayout>
      <Head>
        <title>{asset}</title>
      </Head>
      <SidebarLayout sidebar={<Sidebar asset={asset} />}>
        <h2 sx={{ mt: 0 }}>{asset}</h2>
        <Box>
          <DynamicTVChart symbol={`${asset} rate`} sx={{ height: 8 }} />
        </Box>
      </SidebarLayout>
    </PrimaryLayout>
  );
}

const baseTabStyles: SxStyleProp = {
  flex: 1,
  appearance: 'none',
  mx: 3,
  p: 0,
  mb: 2,
  color: 'textSecondary',
  fontSize: [2, 3],
  fontWeight: 400,
  border: 'none !important',
  bg: 'inherit',
  outline: 'none',
};

const getTabStyles = ({ isActive, isFirst }) => ({
  ...baseTabStyles,
  ...(isActive ? { color: 'primary', fontWeight: 500 } : {}),
  ...(isFirst ? { ml: 0 } : {}),
});

// export const getStaticPaths: GetStaticPaths = async () => {
//   const paths = getAllPostIds();

//   return {
//     paths,
//     fallback: false,
//   };
// };

// export const getStaticProps: GetStaticProps = async ({ params }) => {
//   const postData = await getPostData(params.id as string);

//   return {
//     props: {
//       postData,
//     },
//   };
// };

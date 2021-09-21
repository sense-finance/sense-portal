/** @jsxImportSource theme-ui */
import { Grid, Text, Flex, jsx } from 'theme-ui';
import Head from 'next/head';

import PrimaryLayout from '../components/Layouts/Primary';

export default function FAQ() {
  return (
    <PrimaryLayout>
      <Head>
        <title>FAQ</title>
      </Head>
      <Flex sx={{ width: '100%', justifyContent: 'center' }}>
        <div sx={{ width: ['100%', '684px'], px: [5, 5, 0] }}>
          <h1 sx={{ fontWeight: 300, fontFamily: 'heading', mb: 5 }}>Frequently Asked Questions</h1>
          <Grid>
            <Flex sx={{ flexDirection: 'column', lineHeight: '12px', mb: 3 }}>
              <Text as="h4" sx={{ fontSize: 4 }}>
                What is this portal?
              </Text>
              <Text sx={{ lineHeight: 1.5 }}>
                This portal is the first version of the Sense Portal, the primary web interface for the
                upcoming Sense Protocol.
              </Text>
            </Flex>
            <Flex sx={{ flexDirection: 'column', mb: 3 }}>
              <Text as="h4" sx={{ fontSize: 4 }}>
                What is Sense?
              </Text>
              <Text sx={{ lineHeight: 1.5 }}>
                At{' '}
                <a
                  target="_blank"
                  href="https://sense.finance"
                  rel="noreferrer"
                  sx={{ variant: 'links.primary' }}
                >
                  Sense
                </a>
                , we&apos;re working hard to build new primitives for DeFi. We&apos;re currently developing
                the Sense Protocol, a <strong>decentralized fixed-income protocol</strong> on Ethereum, which
                allows users to manage risk through fixed rates and future yield trading on existing
                yield-bearing assets. Read more about how Sense works in our{' '}
                <a
                  target="_blank"
                  href="https://docs.sense.finance/litepaper/"
                  rel="noreferrer"
                  sx={{ variant: 'links.primary' }}
                >
                  Litepaper
                </a>
                .
              </Text>
            </Flex>
            <Flex sx={{ flexDirection: 'column', mb: 3 }}>
              <Text as="h4" sx={{ fontSize: 4 }}>
                Is Sense Protocol live on mainnet?
              </Text>
              <Text>No. It will launch in Q4 of this year.</Text>
            </Flex>
            <Flex sx={{ flexDirection: 'column', mb: 3 }}>
              <Text as="h4" sx={{ fontSize: 4 }}>
                What are yield-bearing assets?
              </Text>
              <Text>
                Yield-bearing assets are tokens that represent a share of a yield-generating activity, such as
                lending, staking, and protocol dividends. Each carries a unique, floating cash flow realized
                in real-time, commonly measured as an annual percentage yield (APY).
              </Text>
            </Flex>
            <Flex sx={{ flexDirection: 'column', mb: 3 }}>
              <Text as="h4" sx={{ fontSize: 4 }}>
                Where does the data come from?
              </Text>
              <Text>
                Each yield-bearing asset has a public, unique <strong>scale</strong> value, or{' '}
                <a
                  target="_blank"
                  href="https://docs.sense.finance/litepaper/#rate-accumulator"
                  rel="noreferrer"
                  sx={{ variant: 'links.primary' }}
                >
                  rate accumulator
                </a>
                .
              </Text>
            </Flex>
            <Flex sx={{ flexDirection: 'column', mb: 3 }}>
              <Text as="h4" sx={{ fontSize: 4 }}>
                {' '}
                How is the data collected?
              </Text>
              <Text>
                We have a flexible rates crawler that scrapes historical{' '}
                <a
                  target="_blank"
                  href="https://docs.sense.finance/litepaper/#rate-accumulator"
                  rel="noreferrer"
                  sx={{ variant: 'links.primary' }}
                >
                  scale values
                </a>{' '}
                since token deployment.
              </Text>
            </Flex>
            <Flex sx={{ flexDirection: 'column', mb: 4 }}>
              <Text as="h4" sx={{ fontSize: 4 }}>
                {' '}
                Will you add yield-bearing assets from other chains? L2?
              </Text>
              <Text>
                It depends on the tooling, but we&apos;re certainly exploring it. If there&apos;s one
                you&apos;d like to see, please suggest it in our{' '}
                <a
                  target="_blank"
                  href="https://discord.gg/krVGnQgSzG"
                  rel="noreferrer"
                  sx={{ variant: 'links.primary' }}
                >
                  discord
                </a>
                !
              </Text>
            </Flex>
          </Grid>
        </div>
      </Flex>
    </PrimaryLayout>
  );
}

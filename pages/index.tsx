/** @jsx jsx */
import { Container, Heading, Text, Flex, Grid, jsx } from 'theme-ui';
import { Stack, Wrap } from 'raam';
import { alpha } from '@theme-ui/color';
import { useRouter } from 'next/router';

import CTACard from '../components/index/CTACard';
import PrimaryLayout from '../components/Layouts/Primary';

export default function Home(): React.ReactNode {
  // const router = useRouter();
  // if (typeof window !== "undefined") {
  //   router.push("/zeros");
  // }

  return (
    <PrimaryLayout
      home
      sx={{ maxWidth: [null, null, null, 'page', 'dashboard'] }}
    >
      <Stack gap={[4, 6]}>
        <section>
          <Stack gap={[4, 6]}>
            <Container pt={4} sx={{ maxWidth: 'title', textAlign: 'center' }}>
              <Stack gap={5}>
                <Heading as="h1" sx={{ color: 'text', fontSize: [7, 8] }}>
                  Sense Protocol
                </Heading>
                <Text
                  as="p"
                  mb="3"
                  sx={{
                    color: 'text',
                    opacity: '0.7',
                    fontWeight: 500,
                    fontSize: [3, 5],
                    px: [3, 'inherit'],
                  }}
                >
                  A governance-minimized DeFi protocol for fixed-rate lending
                  and rate speculation
                </Text>
              </Stack>
            </Container>
          </Stack>
        </section>

        <section>
          <Stack>
            <Heading as="h1">I&apos;m here to...</Heading>
            <Wrap>
              <CTACard
                title="Earn a Fixed Yield"
                href="/zeros"
                sx={{
                  '&:hover': {
                    backgroundColor: (theme) =>
                      alpha(theme?.colors?.primary, 0.03),
                    borderColor: (theme) => alpha(theme?.colors?.primary, 0.5),
                  },
                }}
              >
                Earn a fixed interest rate on my tokens.
              </CTACard>
              <CTACard
                title="Speculate on DeFi Rates"
                href="/claims"
                sx={{
                  '&:hover': {
                    backgroundColor: (theme) =>
                      alpha(theme?.colors?.accent, 0.03),
                    borderColor: (theme) => alpha(theme?.colors?.accent, 0.5),
                  },
                }}
              >
                Get leverage on Defi Protocol rates.
              </CTACard>
              <CTACard
                title="Provide Liquidity"
                href="/pool"
                sx={{
                  '&:hover': {
                    backgroundColor: (theme) =>
                      alpha(theme?.colors?.secondary, 0.03),
                    borderColor: (theme) =>
                      alpha(theme?.colors?.secondary, 0.5),
                  },
                }}
              >
                Make fees on my yield-bearing assets.
              </CTACard>
            </Wrap>
          </Stack>
        </section>
      </Stack>
    </PrimaryLayout>
  );
}

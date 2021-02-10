/** @jsx jsx */
import { Container, Heading, Text, Flex, Grid, jsx } from 'theme-ui';
import { Stack } from 'raam';
import { alpha } from '@theme-ui/color';
import { useRouter } from 'next/router';

import CTACard from '../components/index/CTACard';
import PrimaryLayout from '../components/layouts/Primary';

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
              <Stack gap={3}>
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
                  A decentralized protocol which converts a yield bearing asset
                  into a zero-coupon bond and a yield-only instrument, thereby
                  allowing fixed rate lending and borrowing
                </Text>
              </Stack>
            </Container>
          </Stack>
        </section>

        <section>
          <Stack>
            <Heading as="h1">I&apos;m here to...</Heading>
            <Grid gap={[4, 5]} sx={{ px: [2, 0] }} columns={[1, 3]}>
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
                Get a fixed interest rate on your money.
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
                Get leverate on Defi Protocol rates.
              </CTACard>
              <CTACard
                title="Earn a Fixed Yield"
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
                Make fees on your yield-bearing assets.
              </CTACard>
            </Grid>
          </Stack>
        </section>
      </Stack>
    </PrimaryLayout>
  );
}

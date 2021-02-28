/** @jsx jsx */
import { Container, Text, Styled, jsx } from 'theme-ui';
import { Stack, Wrap } from 'raam';
import { alpha } from '@theme-ui/color';

import CTACard from '../../components/index/CTACard';
import PrimaryLayout from '../../components/Layouts/Primary';

export default function Home(): React.ReactNode {
  return (
    <PrimaryLayout home sx={{ maxWidth: [null, null, null, 'page', 'dashboard'] }}>
      <Stack gap={[4, 6]}>
        <section>
          <Stack gap={[4, 6]}>
            <Container pt={4} sx={{ maxWidth: 'title', textAlign: 'center' }}>
              <Stack gap={5}>
                <Styled.h1>Sense Protocol</Styled.h1>
                <Text
                  as="p"
                  sx={{
                    mb: 3,
                    opacity: '0.7',
                    fontWeight: 'semiBold',
                    fontSize: [3, 5],
                    px: [3, 'inherit'],
                  }}
                >
                  A governance-minimized DeFi protocol for fixed-rate lending and rate speculation
                </Text>
              </Stack>
            </Container>
          </Stack>
        </section>

        <section>
          <Stack>
            <Styled.h3>I&apos;m here to...</Styled.h3>
            <Wrap>
              <CTACard
                title="Earn a Fixed Yield"
                href="/zeros"
                sx={{
                  '&:hover': {
                    backgroundColor: (theme) => alpha(theme?.colors?.primary, 0.03),
                    borderColor: (theme) => alpha(theme?.colors?.primary, 0.5),
                  },
                }}
              >
                Earn a fixed interest rate on tokens.
              </CTACard>
              <CTACard
                title="Speculate on DeFi Rates"
                href="/claims"
                sx={{
                  '&:hover': {
                    backgroundColor: (theme) => alpha(theme?.colors?.accent, 0.03),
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
                    backgroundColor: (theme) => alpha(theme?.colors?.secondary, 0.03),
                    borderColor: (theme) => alpha(theme?.colors?.secondary, 0.5),
                  },
                }}
              >
                Make fees on yield-bearing assets.
              </CTACard>
            </Wrap>
          </Stack>
        </section>
      </Stack>
    </PrimaryLayout>
  );
}

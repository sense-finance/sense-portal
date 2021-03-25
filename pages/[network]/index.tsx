/** @jsx jsx */
import { Container, Text, Styled, jsx } from 'theme-ui';
import { Stack, Wrap } from 'raam';
import { alpha } from '@theme-ui/color';

import CTACard from '../../components/index/CTACard';
import PrimaryLayout from '../../components/layouts/Primary';

export default function Home(): React.ReactNode {
  return (
    <PrimaryLayout home sx={{ maxWidth: [null, null, null, 'page', 'dashboard'] }}>
      <Stack gap={[4, 6]}>
        <section>
          <Stack gap={3}>
            <Container pt={9} sx={{ maxWidth: 'title', textAlign: 'center' }}>
              <Styled.h1>Fixed-rates and Yield Speculation with no liquidiations</Styled.h1>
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
            </Container>
          </Stack>
        </section>

        <section>
          <Wrap sx={{ display: 'flex', justifyContent: 'center' }}>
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
              title="Speculate on Rates"
              href="/claims"
              sx={{
                color: (theme) => alpha(theme?.colors?.accent, 0.03),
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
        </section>
      </Stack>
    </PrimaryLayout>
  );
}

/** @jsxImportSource theme-ui */
import { Container, Text, Themed, Box, jsx } from 'theme-ui';
import { Stack, Wrap } from 'raam';
import { alpha } from '@theme-ui/color';

import { getNetwork } from '@/lib/network';
import CTACard from '@/components/dashboard/CTACard';
import PrimaryLayout from '@/components/Layouts/Primary';

export default function Dashboard(): React.ReactNode {
  return (
    <PrimaryLayout home>
      <section sx={{ mt: 9 }}>
        {/* <Wrap sx={{ display: "flex", justifyContent: "center" }}> */}
        <CTACard
          title="Explore rates in DeFi"
          href={`/${getNetwork()}/rates/`}
          // @ts-ignore
          sx={{
            // @ts-ignore
            color: (theme) => alpha(theme?.rawColors?.primary, 0.06),
            // @ts-ignore
            '&:hover': {
              backgroundColor: (theme) => alpha(theme?.rawColors?.primary, 0.03),
              borderColor: (theme) => alpha(theme?.rawColors?.primary, 0.5),
            },
          }}
        >
          View the history of rates on yield-bearing assets.
        </CTACard>
        {/* <CTACard
            title="Speculate on Rates"
            href="/claims"
            sx={{
              color: (theme) => alpha(theme?.rawColors?.accent, 0.03),
              "&:hover": {
                backgroundColor: (theme) => alpha(theme?.rawColors?.accent, 0.03),
                borderColor: (theme) => alpha(theme?.rawColors?.accent, 0.5),
              },
            }}
          >
            Get leverage on Defi Protocol rates.
          </CTACard>
          <CTACard
            title="Provide Liquidity"
            href="/pool"
            sx={{
              color: (theme) => alpha(theme?.rawColors?.secondary, 0.03),
              "&:hover": {
                backgroundColor: (theme) => alpha(theme?.rawColors?.secondary, 0.03),
                borderColor: (theme) => alpha(theme?.rawColors?.secondary, 0.5),
              },
            }}
          >
            Make fees on yield-bearing assets.
          </CTACard>
        </Wrap> */}
      </section>
    </PrimaryLayout>
  );
}

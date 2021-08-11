/** @jsxImportSource theme-ui */
import { Container, Text, Themed, Box, jsx } from "theme-ui";
import { Stack, Wrap } from "raam";
import { alpha } from "@theme-ui/color";

import CTACard from "../../components/index/CTACard";
import PrimaryLayout from "../../components/layouts/Primary";

export default function Dashboard(): React.ReactNode {
  return (
    <PrimaryLayout home>
      {/* <section sx={{ mt: 9 }}>
        <Wrap sx={{ display: "flex", justifyContent: "center" }}>
          <CTACard
            title="Earn a Fixed Yield"
            href="/zeros"
            sx={{
              color: (theme) => alpha(theme?.rawColors?.primary, 0.03),
              "&:hover": {
                backgroundColor: (theme) => alpha(theme?.rawColors?.primary, 0.03),
                borderColor: (theme) => alpha(theme?.rawColors?.primary, 0.5),
              },
            }}
          >
            Earn a fixed interest rate on tokens.
          </CTACard>
          <CTACard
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
        </Wrap>
      </section> */}
    </PrimaryLayout>
  );
}

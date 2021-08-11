/** @jsxImportSource theme-ui */
import { Box, Themed, jsx } from "theme-ui";
import Head from "next/head";

import { fadeIn } from "../../../../lib/keyframes";
import PrimaryLayout from "../../../../components/layouts/Primary";

export default function Pool() {
  return (
    <PrimaryLayout sx={{ maxWidth: [null, null, null, "page", "dashboard"] }}>
      <Head>
        <title>Claim Position</title>
      </Head>
      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Themed.h2>Claim position</Themed.h2>
      </Box>
    </PrimaryLayout>
  );
}

/** @jsxImportSource theme-ui */
import { Box, Text, Button, Flex, Heading, Card, Grid, Switch, Label } from "theme-ui";
import Image from "next/image";
import Head from "next/head";

import { fadeIn } from "@/lib/animation/keyframes";
import PrimaryLayout from "@/components/Layouts/Primary";

export default function Dashboard(): React.ReactNode {
  return (
    <PrimaryLayout showFooter={false} showHeader={false}>
      <Head>
        <title>Pool Overview</title>
      </Head>
      <div
        sx={{
          top: 72,
          left: 0,
          right: 0,
          zIndex: 0,
          height: ["50.0rem", "50.0rem", "50.0rem", "50.0rem", "60.0rem"], // 52.8rem
          position: "absolute",
          ".rates-hero": {
            // borderRadius: "roundish",
          },
        }}
      >
        <Image
          src="/images/hero-gradient-3.png"
          layout="fill"
          loading="eager"
          className="rates-hero"
          quality={50}
        />
      </div>

      <Flex sx={{ my: 8, mt: [3, 8], pt: 5, zIndex: 1, justifyContent: "center" }}>
        <Card
          sx={{
            backgroundColor: "white",
            animation: `${fadeIn} 750ms ease`,
            borderRadius: ["0rem", "0rem", "0rem", "roundish"],
            width: "100%",
            boxShadow: "lightPrimary",
            border: "none",
            maxWidth: "128.0rem",
            px: [2, 4, 6, 8, 9],
            py: [3, 8, 8, 8, 8],
            mx: [0, 0, 0, 8, 9],
            height: "100%",
            zIndex: 1,
            position: "relative",
          }}
        >
          {/* <Icon
            name="telescope"
            sx={{ mr: 3, position: "absolute", top: 16, left: 16, width: "2.4rem", height: "auto" }}
          /> */}

          <Box sx={{ width: "100%", textAlign: "center", mt: 5, mb: [3, 5] }}>
            <Heading
              as="h1"
              sx={{ fontSize: ["2.8rem", "4.0rem", "4.8rem"], zIndex: 1, position: "relative" }}
            >
              Overview of all active Spaces
            </Heading>
          </Box>
        </Card>
      </Flex>
    </PrimaryLayout>
  );
}

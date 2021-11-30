import * as React from "react";
import { AppProps } from "next/app";
import { Web3Provider } from "@ethersproject/providers";
import * as FullStory from "@fullstory/browser";
import { ThemeProvider, Flex } from "theme-ui";
import { Web3ReactProvider } from "@web3-react/core";
import { Global } from "@emotion/react";
import Head from "next/head";
import { Toaster } from "react-hot-toast";

import "@reach/combobox/styles.css";
import "@reach/listbox/styles.css";
import "@reach/dialog/styles.css";
import "@reach/tabs/styles.css";

import "../public/fonts/fonts.css";
import theme from "../lib/theme";
import ConnectWallet from "@/components/ConnectWallet";

if (typeof window !== "undefined") {
  FullStory.init({ orgId: "154XK9" });
}

// FullStory.event('Subscribed', {
//   uid_str: '750948353',
//   plan_name_str: 'Professional',
//   plan_price_real: 299,
//   plan_users_int: 10,
//   days_in_trial_int: 42,
//   feature_packs: ['MAPS', 'DEV', 'DATA'],
// });

export default function App({ Component, pageProps }: AppProps): JSX.Element {
  return (
    <div>
      <Head>
        <link rel="preload" href="/fonts/TTHovesLight.woff" as="font" crossOrigin="" />
        <link rel="preload" href="/fonts/TTHovesMedium.woff" as="font" crossOrigin="" />
        <link rel="preload" href="/fonts/PoppinsLight.ttf" as="font" crossOrigin="" />
        <link rel="preload" href="/fonts/PoppinsRegular.ttf" as="font" crossOrigin="" />
        <link rel="preload" href="/images/hero-gradient-2" crossOrigin="" />
        <link rel="preload" href="/images/hero-gradient-3" crossOrigin="" />
        <link rel="shortcut icon" href="/favicon.ico" />
      </Head>
      {/* @ts-ignore */}
      <ThemeProvider theme={theme}>
        <Global
          styles={{
            "*": {
              WebkitFontSmoothing: "antialiased",
              MozOsxFontSmoothing: "grayscale",
              textRendering: "optimizeLegibility",
              boxSizing: "border-box",
            },
            html: {
              /* 10px */
              fontSize: "62.5%",
            },
            body: {
              /* 16px */
              fontSize: "1.6rem",
              margin: 0,
            },
            img: {
              maxWidth: "100%",
            },
          }}
        />
        <Web3ReactProvider getLibrary={(provider) => new Web3Provider(provider)}>
          <ConnectWallet>
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 10 * 1000,
              }}
            />
            <Flex
              sx={{
                flexDirection: "column",
                variant: "layout.root",
                // px: [3, 4],
              }}
            >
              <Component {...pageProps} />
            </Flex>
          </ConnectWallet>
        </Web3ReactProvider>
      </ThemeProvider>
    </div>
  );
}

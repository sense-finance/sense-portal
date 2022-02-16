import { AppProps } from "next/app";
import { Web3Provider } from "@ethersproject/providers";
import { ThemeProvider, Flex } from "theme-ui";
import { Web3ReactProvider } from "@web3-react/core";
import { Global } from "@emotion/react";
import Head from "next/head";

import "@reach/combobox/styles.css";
import "@reach/listbox/styles.css";
import "@reach/dialog/styles.css";
import "@reach/tabs/styles.css";

import "../public/fonts/fonts.css";
import theme from "../lib/theme";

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
        {process.env.NEXT_PUBLIC_FATHOM_SITE_ID && (
          <script
            src="https://cdn.usefathom.com/script.js"
            data-site={process.env.NEXT_PUBLIC_FATHOM_SITE_ID}
            defer
          ></script>
        )}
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
          <Flex
            sx={{
              flexDirection: "column",
              variant: "layout.root",
              // px: [3, 4],
            }}
          >
            <Component {...pageProps} />
          </Flex>
        </Web3ReactProvider>
      </ThemeProvider>
    </div>
  );
}

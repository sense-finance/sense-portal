/** @jsxImportSource theme-ui */
import { AppProps } from "next/app";
import { Web3Provider } from "@ethersproject/providers";
import { ThemeProvider, Flex, useThemeUI, Theme } from "theme-ui";
import { Interpolation } from "@emotion/serialize";
import { Web3ReactProvider } from "@web3-react/core";
import { ErrorBoundary as ReactErrorBoundary } from "react-error-boundary";
import { Global } from "@emotion/react";
import Head from "next/head";
import { SWRConfig } from "swr";
import { SkeletonTheme } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import "@/public/fonts/fonts.css";
import theme from "@/lib/theme";
import NotificationsManager from "@/components/NotificationsManager";
import Error from "@/pages/error";
import { useFetchProtocolState } from "@/stores/protocol";

const globalStyles: Interpolation<Theme> = {
  "*": {
    WebkitFontSmoothing: "antialiased",
    MozOsxFontSmoothing: "grayscale",
    textRendering: "optimizeLegibility",
    boxSizing: "border-box",
  },
  html: {
    /* 10px */
    fontSize: "62.5%",
    scrollBehavior: "smooth",
  },
  body: {
    /* 16px */
    fontSize: "1.6rem",
    margin: 0,
  },
  img: {
    maxWidth: "100%",
  },
};

function Providers({ children }): JSX.Element {
  const { theme } = useThemeUI();
  useFetchProtocolState();

  return (
    <SkeletonTheme
      baseColor={theme?.rawColors?.blue5 as string | undefined}
      highlightColor={theme?.rawColors?.navy5 as string | undefined}
      inline
    >
      <ReactErrorBoundary FallbackComponent={Error}>
        <Web3ReactProvider getLibrary={(provider) => new Web3Provider(provider)}>
          <SWRConfig value={{ fetcher: (url) => fetch(url).then((r) => r.json()) }}>
            <NotificationsManager />
            <Flex
              sx={{
                flexDirection: "column",
                variant: "layout.root",
              }}
            >
              {children}
            </Flex>
          </SWRConfig>
        </Web3ReactProvider>
      </ReactErrorBoundary>
    </SkeletonTheme>
  );
}

export default function App({ Component, pageProps }: AppProps): JSX.Element {
  return (
    <>
      <Head>
        <link rel="preload" href="/fonts/TTHovesLight.woff" as="font" crossOrigin="" />
        <link rel="preload" href="/fonts/TTHovesMedium.woff" as="font" crossOrigin="" />
        <link rel="preload" href="/fonts/PoppinsLight.ttf" as="font" crossOrigin="" />
        <link rel="preload" href="/fonts/PoppinsRegular.ttf" as="font" crossOrigin="" />
        <link rel="shortcut icon" href="/favicon.ico" />
        {process.env.NEXT_PUBLIC_FATHOM_SITE_ID && (
          <script
            src="https://cdn.usefathom.com/script.js"
            data-site={process.env.NEXT_PUBLIC_FATHOM_SITE_ID}
            defer
          ></script>
        )}
        <link rel="dns-prefetch" href="https://eth-goerli.alchemyapi.io" />
        <link rel="dns-prefetch" href="https://api.thegraph.com" />
      </Head>
      <Global styles={globalStyles} />
      {/* @ts-ignore */}
      <ThemeProvider theme={theme}>
        <Providers>
          <Component {...pageProps} />
        </Providers>
      </ThemeProvider>
    </>
  );
}

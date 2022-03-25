import * as React from "react";
import { AppProps } from "next/app";
import { Web3Provider } from "@ethersproject/providers";
import { ThemeProvider, Flex, useThemeUI } from "theme-ui";
import { Web3ReactProvider } from "@web3-react/core";
import { ErrorBoundary } from "react-error-boundary";
import { Global } from "@emotion/react";
import { useRouter } from "next/router";
import Head from "next/head";
import { SWRConfig } from "swr";
import { SkeletonTheme } from "react-loading-skeleton";
import { toast } from "react-hot-toast";

import "@reach/combobox/styles.css";
import "@reach/listbox/styles.css";
import "@reach/dialog/styles.css";
import "@reach/tabs/styles.css";

import "@/public/fonts/fonts.css";

import theme from "@/lib/theme";
import NotificationsManager from "@/components/NotificationsManager";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("_app.tsx");

// This is a workaround to Next's router not working very well after
// `ErrorBoundary` renders the fallback component.
// See https://github.com/sense-finance/sense-portal/pull/182#discussion_r812960042
// for more context.
function Fallback({ error, resetErrorBoundary }): null {
  log.error("Error boundary caught:", error?.message);
  toast.error("An error occurred. Please try again later.");

  React.useLayoutEffect(() => {
    resetErrorBoundary();
  }, [resetErrorBoundary]);

  return null;
}

function Providers({ children }): JSX.Element {
  const { theme } = useThemeUI();
  const router = useRouter();

  const handleReset = () => router.push("/error");

  return (
    <SkeletonTheme
      color={theme?.rawColors?.primary as string | undefined}
      highlightColor={theme?.rawColors?.muted as string | undefined}
    >
      <ErrorBoundary FallbackComponent={Fallback} onReset={handleReset}>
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
      </ErrorBoundary>
    </SkeletonTheme>
  );
}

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
        <link rel="dns-prefetch" href="https://eth-goerli.alchemyapi.io" />
        <link rel="dns-prefetch" href="https://api.thegraph.com" />
      </Head>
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
        }}
      />
      {/* @ts-ignore */}
      <ThemeProvider theme={theme}>
        <Providers>
          <Component {...pageProps} />
        </Providers>
      </ThemeProvider>
    </div>
  );
}

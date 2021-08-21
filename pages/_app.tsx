import { AppProps } from "next/app";
import { SWRConfig } from "swr";
import { ThemeProvider, Flex, ThemeUIStyleObject } from "theme-ui";
import { Web3ReactProvider } from "@web3-react/core";
import { Global } from "@emotion/react";

import "@reach/combobox/styles.css";
import "@reach/listbox/styles.css";
import "@reach/dialog/styles.css";
import "@reach/tabs/styles.css";
import "../lib/fonts.css";

import { fetchJson, getLibrary } from "../lib/utils";

import theme from "../lib/theme";

// TODO do we need a network web3react provider? uniswap has one. why is that?
// TODO local blockchain tx simulator store
//  - random mocks and expected state changes
//  - state machines? xstate?

import {} from "react";

declare module "react" {
  interface Attributes {
    sx?: ThemeUIStyleObject;
  }
}

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div>
      <ThemeProvider theme={theme as any}>
        <SWRConfig
          value={{
            refreshInterval: 5000,
            fetcher: (url) => fetchJson(url),
          }}
        >
          <Global
            styles={{
              "*": {
                WebkitFontSmoothing: "antialiased",
                MozOsxFontSmoothing: "grayscale",
                textRendering: "optimizeLegibility",
                boxSizing: "border-box",
              },
              '[data-reach-listbox-option][aria-selected="true"]': {
                backgroundColor: `${theme.colors.primary} !important`,
              },
              body: {
                margin: 0,
              },
              img: {
                maxWidth: "100%",
              },
            }}
          />
          <Web3ReactProvider getLibrary={getLibrary}>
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
        </SWRConfig>
      </ThemeProvider>
    </div>
  );
}

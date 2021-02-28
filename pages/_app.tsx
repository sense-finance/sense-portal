import { AppProps } from 'next/app';
import Head from 'next/head';
import { SWRConfig } from 'swr';
import { ThemeProvider, Flex } from 'theme-ui';
import { Web3ReactProvider } from '@web3-react/core';
import { Global } from '@emotion/core';

import '@reach/listbox/styles.css';
import '@reach/dialog/styles.css';
import '@reach/tabs/styles.css';

import { fetchJson, getLibrary } from '../lib/utils';

import theme from '../lib/theme';

// TODO do we need a network web3react provider? uniswap has one. why is that?

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div>
      <Head>
        <script type="text/javascript" src="/static/datafeeds/udf/dist/polyfills.js" />
        <script type="text/javascript" src="/static/datafeeds/udf/dist/bundle.js" />
      </Head>

      <ThemeProvider theme={theme}>
        <SWRConfig
          value={{
            refreshInterval: 5000,
            fetcher: (url) => fetchJson(url),
          }}
        >
          <Global
            styles={{
              '*': {
                WebkitFontSmoothing: 'antialiased',
                MozOsxFontSmoothing: 'grayscale',
                boxSizing: 'border-box',
              },
              '[data-reach-listbox-option][aria-selected="true"]': {
                backgroundColor: `${theme.colors.primary} !important`,
              },
              body: {
                margin: 0,
              },
              img: {
                maxWidth: '100%',
              },
            }}
          />
          <Web3ReactProvider getLibrary={getLibrary}>
            <Flex
              sx={{
                flexDirection: 'column',
                variant: 'layout.root',
                px: [3, 4],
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

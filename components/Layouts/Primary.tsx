/** @jsx jsx */
import { Box, Flex, NavLink, jsx } from 'theme-ui';
import { useRouter } from 'next/router';
import Head from 'next/head';

import Header from '../Header';
import { fadeIn } from '../../lib/keyframes';
import { SupportedNetworks, DEFAULT_NETWORK } from '../../lib/constants';

type Props = {
  fade?: boolean;
  home?: boolean;
};

export default function PrimaryLayout({
  children,
  fade = true,
  home = false,
  ...props
}: React.PropsWithChildren<Props>) {
  const router = useRouter();

  const isBrowser = typeof window !== 'undefined';
  // @ts-ignore
  const supportedNetworkQuery = Object.values(SupportedNetworks).includes(router.query.network);
  // if there's a network in the url but it's not known or supported, switch to the default
  if (isBrowser && router.query.network && !supportedNetworkQuery) {
    router.replace(`/${DEFAULT_NETWORK}`);
  }

  return (
    <div>
      <Head>
        <link rel="preload" href="/fonts/FuturaPTExtraBold.otf" as="font" crossOrigin="" />
      </Head>
      {/* Header */}
      <Header />

      {/* Body */}
      <Flex
        sx={{
          mx: 'auto',
          width: '100%',
          flexDirection: 'column',
          minHeight: '100vh',
          animation: fade ? `${fadeIn} 350ms ease` : 'none',
        }}
        {...props}
      >
        <Box as="main" sx={{ width: '100%', flex: '1 1 auto', variant: 'layout.main' }}>
          {children}
        </Box>

        {/* Footer */}
        <footer
          sx={{
            pt: 4,
            pb: 3,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            variant: 'styles.footer',
            fontSize: 2,
          }}
        >
          <NavLink href="/" target="_blank" variant="footer" p={1} sx={{ fontWeight: 400, fontSize: 2 }}>
            Terms
          </NavLink>
          <NavLink href="/" target="_blank" variant="footer" p={2} sx={{ fontWeight: 400, fontSize: 2 }}>
            Privacy Policy
          </NavLink>
          <NavLink href="/" target="_blank" variant="footer" p={2} sx={{ fontWeight: 400, fontSize: 2 }}>
            Status
          </NavLink>
          <div sx={{ mx: 'auto' }} />
          <div sx={{ p: 2 }}>© 2021 Sense Labs</div>
        </footer>
      </Flex>
    </div>
  );
}

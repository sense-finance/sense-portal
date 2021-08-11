/** @jsxImportSource theme-ui */
import { Box, Flex, NavLink, Themed, Text, Heading, Switch, Divider, jsx } from 'theme-ui';
import { lighten } from '@theme-ui/color';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Head from 'next/head';

import Icon from '../Icon';
import Header from '../Header';
import { getNetwork } from '../../lib/network';
import { SupportedNetworks, DEFAULT_NETWORK } from '../../lib/constants';

type Props = {
  home?: boolean;
  closeHref?: string;
};

function SidebarElement({ page, title, icon }) {
  const router = useRouter();

  return (
    <Box sx={{ overflow: 'hidden', mb: 2 }}>
      <Link href={`/${getNetwork()}${page}`}>
        <Box
          sx={{
            p: '4px',
            cursor: 'pointer',
            transition: 'color 0.1s ease',
            '&:hover': { color: router?.asPath?.includes(page) ? null : 'text' },
            color: router?.asPath?.includes(page) ? 'primary' : lighten('text', 0.2),
            fontWeight: router?.asPath?.includes(page) ? 'semiBold' : 'inherit',
          }}
        >
          <Flex sx={{ alignItems: 'center' }}>
            <Box sx={{ p: '2px', mr: '12px', alignItems: 'center' }}>
              <Icon name={icon} size={'20px'} />
            </Box>
            <span
              sx={{
                color: 'text',
                whiteSpace: 'normal',
                fontFeatureSettings: 'pnum',
                fontVariant: 'proportional-nums',
                lineHeight: '20px',
              }}
            >
              <Text sx={{ fontSize: 3 }}>{title}</Text>
            </span>
          </Flex>
        </Box>
      </Link>
    </Box>
  );
}

export default function PrimaryLayout({
  children,
  closeHref,
  home = false,
  ...props
}: React.PropsWithChildren<Props> & { sx?: any }) {
  const router = useRouter();

  const isBrowser = typeof window !== 'undefined';
  // @ts-ignore
  const supportedNetworkQuery = Object.values(SupportedNetworks).includes(router.query.network);
  // if there's a network in the url but it's not known or supported, switch to the default
  if (isBrowser && router.query.network && !supportedNetworkQuery) {
    router.replace(`/${DEFAULT_NETWORK}`);
  }

  return (
    <div {...props}>
      <Head>
        <link rel="preload" href="/fonts/TTHovesLight.woff" as="font" crossOrigin="" />
        <link rel="preload" href="/fonts/TTHovesMedium.woff" as="font" crossOrigin="" />
        <link rel="preload" href="/fonts/PoppinsLight.ttf" as="font" crossOrigin="" />
        <link rel="preload" href="/fonts/PoppinsRegular.ttf" as="font" crossOrigin="" />
      </Head>

      {/* Body */}
      <Flex
        sx={{
          mx: 'auto',
          width: '100%',
          flexDirection: 'column',
          minHeight: '100vh',
        }}
      >
        <Box
          as="main"
          sx={{
            width: '100%',
            flex: '1 1 auto',
            variant: 'layout.main',
            minWidth: '1024px',
            position: 'relative',
          }}
        >
          <Box
            sx={{
              position: 'relative',
              ml: 'auto',
              // pl: "270px", SIDEBAR
              minHeight: '100vh',
              maxWidth: '1690px',
              mx: 8,
            }}
          >
            <Header closeHref={closeHref} />

            <Flex sx={{ px: [3, 4], minHeight: '87vh', flexDirection: 'column', mt: 4 }}>
              <Box sx={{ width: '100%', flex: '1 1 auto', variant: 'layout.main' }}>{children}</Box>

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
                <NavLink
                  href="/"
                  target="_blank"
                  variant="footer"
                  p={1}
                  sx={{ fontWeight: 400, fontSize: 2 }}
                >
                  Terms
                </NavLink>
                <NavLink
                  href="/"
                  target="_blank"
                  variant="footer"
                  p={2}
                  sx={{ fontWeight: 400, fontSize: 2 }}
                >
                  Privacy Policy
                </NavLink>
                <NavLink
                  href="/"
                  target="_blank"
                  variant="footer"
                  p={2}
                  sx={{ fontWeight: 400, fontSize: 2 }}
                >
                  Status
                </NavLink>
                <div sx={{ mx: 'auto' }} />
                <div sx={{ p: 2 }}>© 2021 Sense Finance</div>
              </footer>
            </Flex>
          </Box>

          {/* SIDEBAR */}
          {/* <Box
            sx={{
              bottom: 0,
              justifyContent: "flex-end",
              padding: "13px 12px 20px 20px",
              position: "fixed",
              top: 0,
              width: "270px",
              backgroundColor: "backgroundSecondary",
              borderRight: "1px solid #e3e8ed",
            }}
          >
            <Flex sx={{ height: "100%", flexDirection: "column" }}>
              <Text variant="caps" sx={{ mb: 3, mt: 3, fontSize: 3, textAlign: "center" }}>
                Sense
              </Text>
              <Flex
                sx={{
                  flexDirection: "column",
                  position: "relative",
                  flexGrow: 1,
                  overflowY: "auto",
                  "-webkit-user-select": "none",
                  "-ms-user-select": "none",
                  "user-select": "none",
                }}
              >
                <Themed.ul sx={{ mb: 5 }}>
                  <SidebarElement page="/dashboard" title="Home" icon="home" />
                </Themed.ul>

                <Themed.ul sx={{ mb: 5 }}>
                  <SidebarElement page="/rates" title="Rates" icon="insights" />
                  <SidebarElement page="/zeros" title="Earn" icon="insights" />
                  <SidebarElement page="/claims" title="Invest" icon="telescope" />
                  <SidebarElement page="/issue" title="Issue" icon="versions" />
                </Themed.ul>

                <Box
                  sx={{
                    mt: "auto",
                    color: lighten("text", 0.4),
                    cursor: "default !important",
                    // @ts-ignore
                    label: { cursor: "default !important" },
                  }}
                >
                  <Switch label="Viewing test data" defaultChecked sx={{ fontWeight: "2px" }} />
                </Box>
              </Flex>
            </Flex>
          </Box> */}
        </Box>
      </Flex>
    </div>
  );
}

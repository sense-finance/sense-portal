/** @jsxImportSource theme-ui */
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { lighten } from '@theme-ui/color';
import { useRouter } from 'next/router';
import {
  Flex,
  NavLink,
  Container,
  Close,
  Box,
  IconButton,
  Text,
  Button,
  useColorMode,
  useThemeUI,
  Divider,
  Link as ExternalLink,
  Card,
  jsx,
} from 'theme-ui';
import { useBreakpointIndex } from '@theme-ui/match-media';
import ReactTooltip from 'react-tooltip';

import Search from './Search';
import Icon from './Icon';
import AccountSelect from './Header/AccountSelect';
import { ColorModes, SupportedNetworks } from '../lib/constants';
import { getNetwork } from '../lib/network';
import useAccountsStore from '../stores/accounts';
import { fadeIn } from '@/lib/keyframes';

export default function Header(props): JSX.Element {
  const router = useRouter();
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const bpi = useBreakpointIndex();
  const [mode, setMode] = useColorMode();

  const { theme } = useThemeUI() as any;

  const cycleMode = () => {
    const modes = Object.values(ColorModes) as string[];
    const i = modes.indexOf(mode);
    const next = modes[(i + 1) % modes.length];
    setMode(next);
  };

  const account = useAccountsStore((state) => state.currentAccount);

  return (
    <Box
      as="header"
      pb={[4, 5]}
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        width: '100%',
        zIndex: 2,
        position: 'relative',
      }}
      {...props}
    >
      {/* <ReactTooltip
        place="bottom"
        type="info"
        effect="solid"
        sx={{ boxShadow: theme.shadows.lightPrimary, opacity: "1 !important" }}
        textColor={theme.colors.text}
        backgroundColor={theme.colors.background}
        border={true}
        borderColor={theme.colors.border}
      /> */}

      <Flex
        sx={{ flexDirection: 'row', alignItems: 'center', width: '100%', zIndex: 2, position: 'relative' }}
      >
        <Flex
          sx={{
            width: '100%',
            justifyContent: 'space-between',
            position: 'relative',
            alignItems: 'center',
            backgroundColor: 'white',
            borderBottom: '1px solid',
            borderColor: '#dee2e4',
            py: 3,
            px: 3,
          }}
        >
          <Flex sx={{ width: '200px', m: 0, p: 0 }}>
            <Link href="/">
              <Icon name="logoWithText" sx={{ width: '110px', height: '100%', cursor: 'pointer' }} />
            </Link>
          </Flex>

          {bpi <= 1 ? (
            <IconButton
              aria-label="Show menu"
              ml="3"
              sx={{
                height: '28px',
                width: '24px',
                p: 0,
              }}
              onClick={() => setShowMobileMenu(true)}
            >
              <Icon name="menu" sx={{ width: '18px' }} />
            </IconButton>
          ) : (
            <>
              <ExternalLink
                href="https://sensefinance.notion.site/Sense-is-Hiring-46803aea92234788b8a4621fa3b46ac2"
                target="_blank"
                rel="noreferrer"
                sx={{
                  variant: 'links.nostyle',
                }}
              >
                <Text sx={{ fontWeight: 500, fontFamily: 'heading' }}>We&apos;re hiring</Text>
              </ExternalLink>
              <Flex sx={{ width: '200px', justifyContent: 'flex-end' }}>
                <ExternalLink
                  href="https://docs.sense.finance/rates-api/"
                  target="_blank"
                  rel="noreferrer"
                  sx={{
                    variant: 'links.nostyle',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <Text
                    sx={{
                      ml: 2,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      px: 3,
                      py: 2,
                      borderRadius: 'medium',
                      transition: 'background-color 0.2s ease',
                      fontFamily: 'heading',
                      '&:hover': {
                        backgroundColor: 'muted',
                      },
                    }}
                  >
                    API Docs
                    <Icon mr={2} name="arrowTopRight" size={'8px'} sx={{ opacity: 0.8, mb: 2, ml: 1 }} />
                  </Text>
                </ExternalLink>
                <Link href="/faq">
                  <Text
                    sx={{
                      mr: 2,
                      cursor: 'pointer',
                      px: 3,
                      py: 2,
                      borderRadius: 'medium',
                      transition: 'background-color 0.2s ease',
                      fontFamily: 'TT Hoves',
                      '&:hover': {
                        backgroundColor: 'muted',
                      },
                    }}
                  >
                    FAQ
                  </Text>
                </Link>
              </Flex>
            </>
          )}
        </Flex>

        {/* <IconButton sx={{ ml: 2 }} onClick={cycleMode}>
          <Icon name={mode === "default" ? "sun" : "moon"} sx={{ color: "text" }} />
        </IconButton> */}

        {showMobileMenu && <MobileMenu hide={() => setShowMobileMenu(false)} router={router} />}
      </Flex>
    </Box>
  );
}

const MobileMenu = ({ hide, router }) => {
  useEffect(() => {
    router.events.on('routeChangeComplete', hide);
  }, []);

  return (
    <Container variant="modal" sx={{ zIndex: 2 }}>
      <Close ml="auto" sx={{ display: ['block'], '> svg': { size: [4] } }} onClick={hide} />
      <Flex
        sx={{
          flexDirection: 'column',
          alignItems: 'flex-start',
          mt: 4,
          justifyContent: 'space-between',
          height: '40vh',
          '> a': {
            fontSize: 6,
          },
        }}
      >
        <Link href={{ pathname: '/' }}>
          <NavLink>Home</NavLink>
        </Link>
        <Divider sx={{ width: '100%' }} />
        <Link href={{ pathname: '/faq' }}>
          <NavLink>FAQ</NavLink>
        </Link>
        <Divider sx={{ width: '100%' }} />
        <NavLink
          href="https://sensefinance.notion.site/Sense-is-Hiring-46803aea92234788b8a4621fa3b46ac2"
          target="_blank"
          rel="noreferrer"
          sx={{
            variant: 'links.nostyle',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          We&apos;re Hiring
          <Icon mr={2} name="arrowTopRight" size={4} sx={{ mb: 2, ml: 2 }} />
        </NavLink>
        <Divider sx={{ width: '100%' }} />

        <NavLink
          href="https://docs.sense.finance/rates-api/"
          target="_blank"
          rel="noreferrer"
          sx={{
            variant: 'links.nostyle',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          API Docs
          <Icon mr={2} name="arrowTopRight" size={4} sx={{ mb: 2, ml: 2 }} />
        </NavLink>
      </Flex>
    </Container>
  );
};

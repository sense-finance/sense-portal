/** @jsx jsx */
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Flex,
  NavLink,
  Container,
  Close,
  Box,
  IconButton,
  Button,
  useColorMode,
  Styled,
  jsx,
} from 'theme-ui';
import { useBreakpointIndex } from '@theme-ui/match-media';

import Icon from './Icon';
import AccountSelect from './header/AccountSelect';
import { ColorModes } from '../lib/constants';
import { getNetwork } from '../lib/network';
import useAccountsStore from '../stores/accounts';

export default function Header(props): JSX.Element {
  const router = useRouter();
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const bpi = useBreakpointIndex();
  const [mode, setMode] = useColorMode();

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
      pt={3}
      pb={[4, 5]}
      px={[2, 0]}
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
      }}
      {...props}
    >
      <Flex sx={{ flexDirection: 'row', alignItems: 'center' }}>
        <Link href={{ pathname: '/' }}>
          {/* <IconButton aria-label="Sense home"> */}
          {/* <Icon name="sense_circle" size={4} /> */}
          <Styled.h3 sx={{ m: 0 }}>Sense</Styled.h3>
          {/* </IconButton> */}
        </Link>

        <Link href={{ pathname: `/${getNetwork()}/zeros` }} passHref>
          <NavLink
            p={0}
            sx={{
              display: ['none', 'none', 'flex'],
              ml: 5,
              color: router?.asPath?.includes('/zeros') ? 'primary' : 'text',
            }}
          >
            Earn
          </NavLink>
        </Link>

        <Link href={{ pathname: `/${getNetwork()}/claims` }} passHref>
          <NavLink
            p={0}
            sx={{
              ml: 5,
              display: ['none', 'none', 'flex'],
              color: router?.asPath?.includes('/claims') ? 'primary' : 'text',
            }}
          >
            Speculate
          </NavLink>
        </Link>

        <Link href={{ pathname: `/${getNetwork()}/pools` }} passHref>
          <NavLink
            p={0}
            sx={{
              ml: 5,
              display: ['none', 'none', 'flex'],
              color: router?.asPath?.includes('/pools') ? 'primary' : 'text',
            }}
          >
            Pool
          </NavLink>
        </Link>

        <Link href={{ pathname: '/faq' }} passHref>
          <NavLink
            p={0}
            sx={{
              ml: 5,
              display: ['none', 'none', 'flex'],
              color: router?.asPath?.includes('/faq') ? 'primary' : 'text',
            }}
          >
            FAQ
          </NavLink>
        </Link>
      </Flex>

      <Flex sx={{ flexDirection: 'row', alignItems: 'center' }}>
        <AccountSelect sx={{ ml: ['auto', 3, 0] }} />
        <Button sx={{ ml: 2 }} onClick={cycleMode}>
          {mode === 'default' ? 'light' : mode}
        </Button>

        {bpi <= 1 && (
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
        )}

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
    <Container variant="modal">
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
        {/* <Link href={{ pathname: "/" }}>
        <NavLink>Home</NavLink>
        </Link>
        <Divider sx={{ width: "100%" }} />
        <Link href={{ pathname: "/polling" }}>
        <NavLink>Polling</NavLink>
        </Link>
        <Divider sx={{ width: "100%" }} />
        <Link href={{ pathname: "/executive" }}>
        <NavLink>Executive</NavLink>
        </Link>
        <Divider sx={{ width: "100%" }} />
        <Link href={{ pathname: "/esmodule" }}>
        <NavLink>ES Module</NavLink>
        </Link> */}
      </Flex>
    </Container>
  );
};

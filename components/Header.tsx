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
  Divider,
  Text,
  jsx,
} from 'theme-ui';
import { useBreakpointIndex } from '@theme-ui/match-media';

// import { getNetwork } from "../lib/maker";
import Icon from './Icon';
import AccountSelect from './header/AccountSelect';
import useAccountsStore from '../stores/accounts';

export default function Header(props): JSX.Element {
  //   const network = getNetwork();
  const router = useRouter();
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const bpi = useBreakpointIndex();
  const account = useAccountsStore((state) => state.currentAccount);

  return (
    <Box
      as="header"
      pt={3}
      pb={[4, 5]}
      px={[2, 0]}
      variant="styles.header"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
      }}
      {...props}
    >
      <Link href={{ pathname: '/' }}>
        <IconButton aria-label="Sense home">
          {/* <Icon name="sense_circle" size={4} /> */}
          <h2>Sense</h2>
        </IconButton>
      </Link>

      <Flex sx={{ flexDirection: 'row', alignItems: 'center' }}>
        {/* <Link href={{ pathname: "/polling" }} passHref>
          <NavLink
            p={0}
            sx={{
              display: ["none", "block"],
              ml: [0, 4, "auto"],
              color: router?.asPath?.startsWith("/polling")
                ? "primary"
                : undefined,
            }}
          >
            Polling
          </NavLink>
        </Link> */}

        {/* 
        {bpi > 1 && account && router.pathname.includes("polling") && (
          <BallotStatus mr={3} />
        )} */}

        <AccountSelect sx={{ ml: ['auto', 3, 0] }} />

        {bpi === 0 && (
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

        {showMobileMenu && (
          <MobileMenu hide={() => setShowMobileMenu(false)} router={router} />
        )}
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
      <Close
        ml="auto"
        sx={{ display: ['block'], '> svg': { size: [4] } }}
        onClick={hide}
      />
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

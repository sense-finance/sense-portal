/** @jsxImportSource theme-ui */
import { useReducer, useEffect, PropsWithChildren } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  Flex,
  NavLink,
  Container,
  Close,
  Box,
  IconButton,
  Text,
  Divider,
  ThemeUIStyleObject,
  useColorMode,
} from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";

import Icon from "@/components/Icon";
import AccountSelect from "@/components/header/AccountSelect";
import { SupportedNetworks } from "@/lib/constants";
import ExternalLink from "@/components/ExternalLink";
import { ColorModes } from "@/lib/theme/palette";

const linkStyles = {
  mt: "0.1rem",
  cursor: "pointer",
  px: 4,
  py: 2,
  borderRadius: "medium",
  fontFamily: "heading",
  "&:hover": {
    backgroundColor: "muted",
  },
};

const topNavLinkStyles = {
  ...linkStyles,
  "&:hover": { backgroundColor: "border", color: "primary" },
};

interface HeaderTabProps {
  href: string;
  active: boolean;
}

function HeaderTab({ children, active, href }: PropsWithChildren<HeaderTabProps>): JSX.Element {
  const [colorMode] = useColorMode();
  const isDarkTheme = colorMode === ColorModes.DARK;

  return (
    <Link href={href}>
      <Text
        sx={
          active
            ? {
                ...linkStyles,
                backgroundColor: isDarkTheme ? "muted" : "lighterPrimary",
                "&:hover": {
                  backgroundColor: isDarkTheme ? "muted" : "lighterPrimary",
                  color: "text",
                },
              }
            : {
                ...linkStyles,
                backgroundColor: "background",
                "&:hover": {
                  backgroundColor: "background",
                  color: "primary",
                },
              }
        }
      >
        {children}
      </Text>
    </Link>
  );
}

function ThemeToggler(): JSX.Element {
  const [colorMode, setColorMode] = useColorMode();
  const isDarkTheme = colorMode === ColorModes.DARK;

  return (
    <IconButton
      aria-label="Toggle Dark Mode"
      onClick={() => setColorMode(isDarkTheme ? ColorModes.LIGHT : ColorModes.DARK)}
    >
      <span
        sx={{
          // Screen-reader only text
          position: "absolute",
          width: "1rem",
          height: "1rem",
          padding: 0,
          margin: "-1rem",
          overflow: "hidden",
          clip: "rect(0,0,0,0)",
          whiteSpace: "nowrap",
          borderWidth: 0,
        }}
      >
        Toggle theme
      </span>
      <Icon
        name={isDarkTheme ? "moon" : "sun"}
        sx={{
          mt: "-0.2rem",
          width: 3,
          height: 3,
          color: "text",
          backgroundColor: "transparent",
          "&:hover": {
            transform: "scale(1.1)",
          },
        }}
      />
    </IconButton>
  );
}

const TABS = [
  {
    path: "rates",
    title: "Yields",
  },
  {
    path: "fixed",
    title: "Fixed Rates",
  },
  {
    path: "pool",
    title: "Pool",
  },
  {
    path: "portfolio",
    title: "Portfolio",
  },
  {
    path: "faucet",
    title: "Faucet",
  },
];

interface HeaderProps {
  sx?: ThemeUIStyleObject;
}

export default function Header(props: HeaderProps): JSX.Element {
  const router = useRouter();
  const network = router?.query?.network ?? SupportedNetworks.ETH_MAINNET;
  const [showMobileMenu, toggleShowMobileMenu] = useReducer((prevShow) => !prevShow, false);
  const bpi = useBreakpointIndex();

  return (
    <Box
      as="header"
      sx={{
        width: "100%",
        zIndex: 2,
        position: "relative",
      }}
      {...props}
    >
      {bpi > 1 && (
        <Flex sx={{ backgroundColor: "border" }}>
          <Flex
            sx={{
              width: "100%",
              maxWidth: "90%",
              mx: "auto",
              justifyContent: "flex-end",
              alignItems: "center",
            }}
          >
            <ExternalLink
              href="https://sensefinance.notion.site/Sense-is-Hiring-46803aea92234788b8a4621fa3b46ac2"
              sx={topNavLinkStyles}
            >
              We&apos;re hiring
            </ExternalLink>
            <ExternalLink href="https://docs.sense.finance/rates-api/" sx={topNavLinkStyles}>
              API Docs
            </ExternalLink>
            <Link href="/faq">
              <Text sx={{ ...topNavLinkStyles, mr: "-0.8rem" }}>FAQ</Text>
            </Link>
            <ThemeToggler />
          </Flex>
        </Flex>
      )}
      <Flex
        sx={{
          width: "100%",
          alignItems: "center",
          backgroundColor: "background",
          borderBottom: "0.1rem solid",
          borderColor: "border",
          py: 3,
        }}
      >
        <Flex
          sx={{
            width: "100%",
            justifyContent: "space-between",
            maxWidth: "90%",
            mx: "auto",
          }}
        >
          <Flex sx={{ m: 0, p: 0, gap: 7 }}>
            <Link href={`/${network}/rates`}>
              <Icon name="logoWithText" sx={{ width: "11.0rem", height: "100%", cursor: "pointer" }} />
            </Link>
            {bpi > 1 && (
              <Flex sx={{ alignItems: "center" }}>
                {TABS.map((tab) => (
                  <HeaderTab
                    key={tab.path}
                    href={`/${network}/${tab.path}`}
                    active={router.pathname.includes(tab.path)}
                  >
                    {tab.title}
                  </HeaderTab>
                ))}
              </Flex>
            )}
          </Flex>

          {bpi <= 1 ? (
            <IconButton
              aria-label="Show menu"
              ml="3"
              sx={{
                height: "2.8rem",
                width: "2.4rem",
                p: 0,
              }}
              onClick={toggleShowMobileMenu}
            >
              <Icon name="menu" sx={{ width: "1.8rem" }} />
            </IconButton>
          ) : (
            <AccountSelect />
          )}
          {showMobileMenu && <MobileMenu hide={toggleShowMobileMenu} router={router} />}
        </Flex>
      </Flex>
    </Box>
  );
}

const MobileMenu = ({ hide, router }) => {
  const network = router?.query?.network ?? SupportedNetworks.ETH_MAINNET;
  useEffect(() => {
    router.events.on("routeChangeComplete", hide);
  }, []);

  return (
    <Container variant="modal" sx={{ zIndex: 2 }}>
      <Close ml="auto" sx={{ display: ["block"], "> svg": { size: [4] } }} onClick={hide} />
      <Flex
        sx={{
          flexDirection: "column",
          alignItems: "flex-start",
          mt: 4,
          justifyContent: "space-between",
          height: "40vh",
          "> a": {
            fontSize: 6,
          },
        }}
      >
        <Link href={{ pathname: "/" }}>
          <NavLink>Home</NavLink>
        </Link>
        <Divider sx={{ width: "100%" }} />
        <Link href={{ pathname: "/faq" }}>
          <NavLink>FAQ</NavLink>
        </Link>
        <Link href={{ pathname: `/${network}/rates` }}>
          <NavLink>Yields</NavLink>
        </Link>
        <Link href={{ pathname: `/${network}/fixed` }}>
          <NavLink>Fixed Rates</NavLink>
        </Link>
        <Link href={{ pathname: `/${network}/pool` }}>
          <NavLink>Pool</NavLink>
        </Link>
        <Link href={{ pathname: `/${network}/portfolio` }}>
          <NavLink>Portfolio</NavLink>
        </Link>
        <Link href={{ pathname: `/${network}/faucet` }}>
          <NavLink>Faucet</NavLink>
        </Link>
        <Divider sx={{ width: "100%" }} />
        <NavLink
          href="https://sensefinance.notion.site/Sense-is-Hiring-46803aea92234788b8a4621fa3b46ac2"
          target="_blank"
          rel="noreferrer"
          sx={{
            variant: "links.nostyle",
            display: "flex",
            alignItems: "center",
          }}
        >
          We&apos;re Hiring
          <Icon name="arrowTopRight" size={4} sx={{ mb: 2, mx: 2 }} />
        </NavLink>
        <Divider sx={{ width: "100%" }} />

        <NavLink
          href="https://docs.sense.finance/rates-api/"
          target="_blank"
          rel="noreferrer"
          sx={{
            variant: "links.nostyle",
            display: "flex",
            alignItems: "center",
          }}
        >
          API Docs
          <Icon name="arrowTopRight" size={4} sx={{ mb: 2, mx: 2 }} />
        </NavLink>
      </Flex>
    </Container>
  );
};

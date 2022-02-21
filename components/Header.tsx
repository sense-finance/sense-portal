/** @jsxImportSource theme-ui */
import { useReducer, useEffect } from "react";
import Link from "next/link";
import { Menu, MenuItems, MenuPopover, MenuButton, MenuItem } from "@reach/menu-button";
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
} from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";

import Icon from "@/components/Icon";
import AccountSelect from "@/components/header/AccountSelect";
import { SupportedNetworks } from "@/lib/constants";
import ExternalLink from "@/components/ExternalLink";
import { doNothing } from "@/lib/utils";

const linkStyles = {
  mt: "0.1rem",
  cursor: "pointer",
  px: 4,
  py: 2,
  borderRadius: "medium",
  transition: "background-color 0.2s ease",
  fontFamily: "TT Hoves",
  "&:hover": {
    backgroundColor: "muted",
  },
};

const topNavLinkStyles = {
  ...linkStyles,
  "&:hover": { backgroundColor: "border", color: "primary" },
};

const getTabStyles = (pathname: string, name: string) =>
  pathname.includes(name)
    ? {
        ...linkStyles,
        backgroundColor: "lighterPrimary",
        "&:hover": {
          backgroundColor: "lighterPrimary",
          color: "text",
        },
      }
    : {
        ...linkStyles,
        backgroundColor: "white",
        "&:hover": {
          backgroundColor: "white",
          color: "primary",
        },
      };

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
      <Flex
        sx={{
          width: "100%",
          alignItems: "center",
          backgroundColor: "white",
          borderBottom: "0.1rem solid",
          borderColor: "#dee2e4",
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
                <Link href={`/${network}/rates`}>
                  <Text sx={getTabStyles(router.pathname, "rates")}>Yields</Text>
                </Link>
                <Link href={`/${network}/fixed`}>
                  <Text sx={getTabStyles(router.pathname, "fixed")}>Fixed Rates</Text>
                </Link>
                <Link href={`/${network}/pool`}>
                  <Text sx={getTabStyles(router.pathname, "pool")}>Pool</Text>
                </Link>
                <Link href={`/${network}/portfolio`}>
                  <Text sx={getTabStyles(router.pathname, "portfolio")}>Portfolio</Text>
                </Link>
                <Link href={`/${network}/faucet`}>
                  <Text sx={getTabStyles(router.pathname, "faucet")}>Faucet</Text>
                </Link>
              </Flex>
            )}
          </Flex>

          <Flex sx={{ alignItems: "center", gap: 4 }}>
            <AccountSelect sx={{ display: ["hidden", "auto"] }} />

            {bpi >= 1 ? (
              <Menu>
                <MenuButton
                  sx={{ border: 0, background: "unset", p: 0, cursor: "pointer" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Icon name="menu" sx={{ width: "1.8rem" }} />
                </MenuButton>
                <MenuPopover
                  role="menu"
                  sx={{ variant: "popover.primary", minWidth: "15.2rem", zIndex: 2 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <MenuItems>
                    <a
                      sx={{ variant: "links.nostyle" }}
                      href="https://sensefinance.notion.site/Sense-is-Hiring-46803aea92234788b8a4621fa3b46ac2"
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MenuItem sx={{ variant: "popover.item.primary", color: "text" }} onSelect={doNothing}>
                        <Flex sx={{ alignItems: "center" }}>
                          <Icon name="search" sx={{ width: "1.8rem" }} />
                          <span sx={{ ml: 1 }}>We&apos;re hiring</span>
                        </Flex>
                      </MenuItem>
                    </a>
                    <a
                      sx={{ variant: "links.nostyle" }}
                      href="https://docs.sense.finance/rates-api/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MenuItem sx={{ variant: "popover.item.primary", color: "text" }} onSelect={doNothing}>
                        <Flex sx={{ alignItems: "center" }}>
                          <Icon name="search" sx={{ width: "1.8rem" }} />
                          <span sx={{ ml: 1 }}>API Docs</span>
                        </Flex>
                      </MenuItem>
                    </a>
                    <Link href="/faq">
                      <MenuItem sx={{ variant: "popover.item.primary", color: "text" }} onSelect={doNothing}>
                        <Flex sx={{ alignItems: "center" }}>
                          <Icon name="search" sx={{ width: "1.8rem" }} />

                          <span sx={{ ml: 1 }}>FAQ</span>
                        </Flex>
                      </MenuItem>
                    </Link>
                  </MenuItems>
                </MenuPopover>
              </Menu>
            ) : (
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
            )}
          </Flex>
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

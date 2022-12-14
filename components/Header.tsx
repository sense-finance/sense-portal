/** @jsxImportSource theme-ui */
import { useReducer, useEffect, PropsWithChildren } from "react";
import Link from "next/link";
import * as Menu from "@radix-ui/react-dropdown-menu";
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
import { ColorModes } from "@/lib/theme/palette";
import { doNothing } from "@/lib/utils";
import { getNetwork } from "@/lib/network";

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

interface HeaderTabProps {
  href: string;
  active: boolean;
}

function HeaderTab({ children, active, href }: PropsWithChildren<HeaderTabProps>): JSX.Element {
  return (
    <Link href={href}>
      <Text
        sx={
          active
            ? {
                ...linkStyles,
                backgroundColor: "highlightPrimary",
                "&:hover": {
                  backgroundColor: "highlightPrimary",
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

  const handleClick = (e: any): void => {
    e.stopPropagation();

    setColorMode(isDarkTheme ? ColorModes.LIGHT : ColorModes.DARK);
  };

  return (
    <Menu.Item
      sx={{ variant: "popover.item.primary", color: "text" }}
      onMouseUp={handleClick}
      onSelect={doNothing}
    >
      <Flex sx={{ alignItems: "center" }}>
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
            ml: -"0.2rem",
            size: "2.4rem",
            color: "text",
            backgroundColor: "transparent",
            "&:hover": {
              transform: "scale(1.1)",
            },
          }}
        />
        <span sx={{ ml: 2 }}>{isDarkTheme ? "Light" : "Dark"} Mode</span>
      </Flex>
    </Menu.Item>
  );
}

const NAV_PAGES = [
  {
    path: "rates",
    title: "Trade",
    // allowedNetworks defaults to all networks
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
    path: "faucet",
    title: "Faucet",
    allowedNetworks: [SupportedNetworks.ETH_GOERLI],
  },
];

interface HeaderProps {
  sx?: ThemeUIStyleObject;
}

export default function Header(props: HeaderProps): JSX.Element {
  const router = useRouter();
  const network = (router?.query?.network ?? SupportedNetworks.ETH_MAINNET) as SupportedNetworks;
  const [showMobileMenu, toggleShowMobileMenu] = useReducer((prevShow) => !prevShow, false);
  const bpi = useBreakpointIndex();

  return (
    <Box
      as="header"
      sx={{
        height: "7.5rem",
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
            <Link href={`/${network}/`}>
              <Icon name="logoWithText" sx={{ width: "11.0rem", height: "100%", cursor: "pointer" }} />
            </Link>
            {bpi > 1 && (
              <Flex sx={{ alignItems: "center" }}>
                <HeaderTab href={`/${network}`} active={router.asPath === `/${network}`}>
                  Portfolio
                </HeaderTab>
                {NAV_PAGES.map((page) =>
                  !page.allowedNetworks || page.allowedNetworks.includes(network) ? (
                    <HeaderTab
                      key={page.path}
                      href={`/${network}/${page.path}`}
                      active={router.pathname.includes(page.path)}
                    >
                      {page.title}
                    </HeaderTab>
                  ) : null
                )}
              </Flex>
            )}
          </Flex>

          <Flex sx={{ alignItems: "center", gap: 4 }}>
            <AccountSelect sx={{ display: ["hidden", "auto"] }} />

            {bpi >= 1 ? (
              <Menu.Root>
                <Menu.Trigger asChild onClick={(e) => e.stopPropagation()}>
                  <div
                    tabIndex={0}
                    sx={{
                      display: "flex",
                      borderStyle: "solid",
                      borderWidth: "0.1rem",
                      borderColor: "transparent",
                      borderRadius: "small",
                      background: "unset",
                      p: 0,
                      cursor: "pointer",
                      "&:hover": {
                        backgroundColor: "muted",
                        color: "mutedNeutral",
                      },
                      "&:focus": {
                        outline: "none",
                        borderColor: "border",
                      },
                    }}
                  >
                    <Icon name="menu" sx={{ size: "2.4rem" }} />
                  </div>
                </Menu.Trigger>
                <Menu.Content
                  align="start"
                  sx={{ variant: "popover.primary", minWidth: "15.8rem", zIndex: 2, py: 2, mt: 2 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {process.env.NEXT_PUBLIC_ADAPTERS_UI ? (
                    <>
                      <Menu.Item
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          variant: "popover.item.primary",
                          color: "text",
                        }}
                        onSelect={() => router.push(`/${getNetwork()}/adapters`)}
                      >
                        <span sx={{ ml: 2 }}>Adapters</span>
                      </Menu.Item>
                      <div sx={{ borderBottom: "0.1rem solid", borderColor: "border", mx: 2 }}></div>
                    </>
                  ) : undefined}
                  <a
                    sx={{ variant: "links.nostyle" }}
                    href="https://sensefinance.notion.site/Sense-is-Hiring-46803aea92234788b8a4621fa3b46ac2"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Menu.Item
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        variant: "popover.item.primary",
                        color: "text",
                      }}
                      onSelect={doNothing}
                    >
                      <Icon name="personAdd" sx={{ size: "2.4rem" }} />
                      <span sx={{ ml: 2 }}>We&apos;re hiring</span>
                    </Menu.Item>
                  </a>
                  <a
                    sx={{ variant: "links.nostyle" }}
                    href="https://docs.sense.finance/developers/rates-api/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Menu.Item
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        variant: "popover.item.primary",
                        color: "text",
                      }}
                      onSelect={doNothing}
                    >
                      <Icon name="externalLink" sx={{ size: "2.4rem" }} />
                      <span sx={{ ml: 2 }}>API Docs</span>
                    </Menu.Item>
                  </a>
                  <a
                    sx={{ variant: "links.nostyle" }}
                    href="https://docs.sense.finance/docs/faq/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Menu.Item
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        variant: "popover.item.primary",
                        color: "text",
                      }}
                      onSelect={doNothing}
                    >
                      <Icon name="questionMark" sx={{ size: "2.4rem" }} />
                      <span sx={{ ml: 2 }}>FAQ</span>
                    </Menu.Item>
                  </a>
                  <a
                    sx={{ variant: "links.nostyle" }}
                    href="https://dune.com/aby/sense-v1"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Menu.Item
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        variant: "popover.item.primary",
                        color: "text",
                      }}
                      onSelect={doNothing}
                    >
                      <Icon name="telescope" sx={{ size: "2.4rem" }} />
                      <span sx={{ ml: 2 }}>Analytics</span>
                    </Menu.Item>
                  </a>
                  <a
                    sx={{ variant: "links.nostyle" }}
                    href="https://immunefi.com/bounty/sense/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Menu.Item
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        variant: "popover.item.primary",
                        color: "text",
                      }}
                      onSelect={doNothing}
                    >
                      <Icon name="bug" sx={{ size: "2.4rem" }} />
                      <span sx={{ ml: 2 }}>Bug Bounty</span>
                    </Menu.Item>
                  </a>
                  <ThemeToggler />
                </Menu.Content>
              </Menu.Root>
            ) : (
              <IconButton
                aria-label="show menu"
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
    <Container variant="modal" sx={{ zIndex: 2, overflowY: "scroll" }}>
      <Close ml="auto" sx={{ display: ["block"], "> svg": { size: [4] } }} onClick={hide} />
      <Flex
        sx={{
          flexDirection: "column",
          alignItems: "flex-start",
          mt: 3,
          justifyContent: "space-between",
          height: "40vh",
          "> a": {
            fontSize: 5,
          },
        }}
      >
        <Link href={{ pathname: `/${network}/` }}>
          <NavLink>Portfolio</NavLink>
        </Link>
        <Divider sx={{ width: "100%" }} />
        {NAV_PAGES.map((tab) =>
          !tab.allowedNetworks || tab.allowedNetworks.includes(network) ? (
            <Link href={{ pathname: `/${network}/${tab.path}` }}>
              <NavLink>{tab.title}</NavLink>
            </Link>
          ) : null
        )}
        <Divider sx={{ width: "100%" }} />
        <NavLink
          href="https://docs.sense.finance/docs/faq/"
          target="_blank"
          rel="noreferrer"
          sx={{
            variant: "links.nostyle",
            display: "flex",
            alignItems: "center",
          }}
        >
          FAQ
          <Icon name="arrowTopRight" size={3} sx={{ mb: 2, mx: 2 }} />
        </NavLink>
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
          <Icon name="arrowTopRight" size={3} sx={{ mb: 2, mx: 2 }} />
        </NavLink>
        <NavLink
          href="https://docs.sense.finance/developers/rates-api/"
          target="_blank"
          rel="noreferrer"
          sx={{
            variant: "links.nostyle",
            display: "flex",
            alignItems: "center",
          }}
        >
          API Docs
          <Icon name="arrowTopRight" size={3} sx={{ mb: 2, mx: 2 }} />
        </NavLink>
        <NavLink
          href="https://immunefi.com/bounty/sense/"
          target="_blank"
          rel="noreferrer"
          sx={{
            variant: "links.nostyle",
            display: "flex",
            alignItems: "center",
          }}
        >
          Bug Bounty
          <Icon name="arrowTopRight" size={3} sx={{ mb: 2, mx: 2 }} />
        </NavLink>
      </Flex>
    </Container>
  );
};

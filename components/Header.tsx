/** @jsxImportSource theme-ui */
import { useState, useEffect } from "react";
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
  // useColorMode,
  // useThemeUI,
  Divider,
  Link as ExternalLink,
} from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";

// import Search from './Search';
import Icon from "./Icon";
import AccountSelect from "./header/AccountSelect";
import { SupportedNetworks } from "../lib/constants";
// import { ColorModes, SupportedNetworks } from "../lib/constants";

export default function Header(props): JSX.Element {
  const router = useRouter();
  const network = router?.query?.network ?? SupportedNetworks.ETH_MAINNET;
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const bpi = useBreakpointIndex();
  // const [mode, setMode] = useColorMode();

  // Dark/Light theme selector
  // const { theme } = useThemeUI() as any;
  // const cycleMode = () => {
  //   const modes = Object.values(ColorModes) as string[];
  //   const i = modes.indexOf(mode);
  //   const next = modes[(i + 1) % modes.length];
  //   setMode(next);
  // };

  return (
    <Box
      as="header"
      sx={{
        display: "flex",
        justifyContent: "space-between",
        width: "100%",
        zIndex: 2,
        position: "relative",
      }}
      {...props}
    >
      <Flex
        sx={{ flexDirection: "row", alignItems: "center", width: "100%", zIndex: 2, position: "relative" }}
      >
        <Flex
          sx={{
            width: "100%",
            justifyContent: "space-between",
            position: "relative",
            alignItems: "center",
            backgroundColor: "white",
            borderBottom: "0.1rem solid",
            borderColor: "#dee2e4",
            py: 3,
            px: 3,
          }}
        >
          <Flex sx={{ m: 0, p: 0 }}>
            <Link href={`/${network}/rates`}>
              <Icon name="logoWithText" sx={{ width: "11.0rem", height: "100%", cursor: "pointer" }} />
            </Link>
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
              onClick={() => setShowMobileMenu(true)}
            >
              <Icon name="menu" sx={{ width: "1.8rem" }} />
            </IconButton>
          ) : (
            <Flex sx={{ justifyContent: "flex-end" }}>
              <Link href={`/${network}/rates`}>
                <Text
                  sx={{
                    mt: "0.1rem",
                    mr: 2,
                    cursor: "pointer",
                    px: 3,
                    py: 2,
                    borderRadius: "medium",
                    transition: "background-color 0.2s ease",
                    fontFamily: "TT Hoves",
                    "&:hover": {
                      backgroundColor: "muted",
                    },
                  }}
                >
                  Rates
                </Text>
              </Link>
              <Link href={`/${network}/portfolio`}>
                <Text
                  sx={{
                    mt: "0.1rem",
                    mr: 2,
                    cursor: "pointer",
                    px: 3,
                    py: 2,
                    borderRadius: "medium",
                    transition: "background-color 0.2s ease",
                    fontFamily: "TT Hoves",
                    "&:hover": {
                      backgroundColor: "muted",
                    },
                  }}
                >
                  Portfolio
                </Text>
              </Link>
              <Link href="/faq">
                <Text
                  sx={{
                    mt: "0.1rem",
                    mr: 2,
                    cursor: "pointer",
                    px: 3,
                    py: 2,
                    borderRadius: "medium",
                    transition: "background-color 0.2s ease",
                    fontFamily: "TT Hoves",
                    "&:hover": {
                      backgroundColor: "muted",
                    },
                  }}
                >
                  FAQ
                </Text>
              </Link>
              <ExternalLink
                href="https://sensefinance.notion.site/Sense-is-Hiring-46803aea92234788b8a4621fa3b46ac2"
                target="_blank"
                rel="noreferrer"
                sx={{
                  variant: "links.nostyle",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <Text
                  sx={{
                    ml: 2,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    px: 3,
                    py: 2,
                    borderRadius: "medium",
                    transition: "background-color 0.2s ease",
                    fontFamily: "heading",
                    "&:hover": {
                      backgroundColor: "muted",
                    },
                  }}
                >
                  We&apos;re hiring
                  <Icon name="arrowTopRight" size={"0.8rem"} sx={{ opacity: 0.8, mb: 2, ml: 1, mr: 2 }} />
                </Text>
              </ExternalLink>
              <ExternalLink
                href="https://docs.sense.finance/rates-api/"
                target="_blank"
                rel="noreferrer"
                sx={{
                  variant: "links.nostyle",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <Text
                  sx={{
                    ml: 2,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    px: 3,
                    py: 2,
                    borderRadius: "medium",
                    transition: "background-color 0.2s ease",
                    fontFamily: "heading",
                    "&:hover": {
                      backgroundColor: "muted",
                    },
                  }}
                >
                  API Docs
                  <Icon name="arrowTopRight" size={"0.8rem"} sx={{ opacity: 0.8, mb: 2, ml: 1, mr: 2 }} />
                </Text>
              </ExternalLink>
              <AccountSelect />
            </Flex>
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
        <Link href={{ pathname: `/${network}/portfolio` }}>
          <NavLink>Portfolio</NavLink>
        </Link>
        <Link href={{ pathname: `/${network}/rates` }}>
          <NavLink>Rates</NavLink>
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

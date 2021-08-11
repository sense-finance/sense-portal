/** @jsxImportSource theme-ui */
import { useState, useEffect } from "react";
import Link from "next/link";
import { lighten } from "@theme-ui/color";
import { useRouter } from "next/router";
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
  Themed,
  jsx,
} from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import ReactTooltip from "react-tooltip";

import Search from "./Search";
import Icon from "./Icon";
import AccountSelect from "./header/AccountSelect";
import { ColorModes, SupportedNetworks } from "../lib/constants";
import { getNetwork } from "../lib/network";
import useAccountsStore from "../stores/accounts";

export default function Header({ closeHref, ...props }): JSX.Element {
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

  const onDetailPage = router.pathname.endsWith("[id]") || router.pathname.endsWith("[asset]");
  const onFaq = router.pathname.endsWith("faq");

  return (
    <Box
      as="header"
      pt={3}
      pb={[4, 5]}
      px={[2, 0]}
      sx={{
        display: "flex",
        justifyContent: "space-between",
        width: "100%",
      }}
      {...props}
    >
      <ReactTooltip
        place="bottom"
        type="info"
        effect="solid"
        sx={{ boxShadow: theme.shadows.lightPrimary, opacity: "1 !important" }}
        textColor={theme.colors.text}
        backgroundColor={theme.colors.background}
        border={true}
        borderColor={theme.colors.border}
      />
      {onDetailPage || onFaq ? (
        <Close
          onClick={() => (closeHref ? router.push(closeHref) : router.back())}
          sx={{ color: "text", opacity: 70 }}
        />
      ) : (
        <Search />
      )}
      <Flex sx={{ flexDirection: "row", alignItems: "center" }}>
        <Link href="/faq">
          <Flex
            sx={{
              ml: ["auto", 3, 0],
              alignItems: "center",
              cursor: "pointer",
              transition: "color 0.1s ease",
              "&:hover": { color: "text" },
              color: lighten("text", 0.2),
              display: router?.asPath?.includes("faq") ? "none" : null,
            }}
          >
            <Icon name="pin" sx={{ mr: 2 }} />
            <Text sx={{ color: "text" }}>FAQ</Text>
          </Flex>
        </Link>

        <Text sx={{ ml: 5 }} data-tip="The connected network">
          <Flex sx={{ alignItems: "center", cursor: "default" }}>
            <Icon name="ethereum_outline" size={4} sx={{ color: "text", mr: 2, width: "18px" }} />
            {
              {
                [SupportedNetworks.ETH_MAINNET]: "Mainnet",
                [SupportedNetworks.ETH_KOVAN]: "Kovan",
                [SupportedNetworks.ETH_TESTCHAIN]: "Testchain",
              }[getNetwork()]
            }
          </Flex>
        </Text>
        <AccountSelect sx={{ ml: 5 }} />
        <IconButton sx={{ ml: 2 }} onClick={cycleMode}>
          <Icon name={mode === "default" ? "sun" : "moon"} sx={{ color: "text" }} />
        </IconButton>

        {bpi <= 1 && (
          <IconButton
            aria-label="Show menu"
            ml="3"
            sx={{
              height: "28px",
              width: "24px",
              p: 0,
            }}
            onClick={() => setShowMobileMenu(true)}
          >
            <Icon name="menu" sx={{ width: "18px" }} />
          </IconButton>
        )}

        {showMobileMenu && <MobileMenu hide={() => setShowMobileMenu(false)} router={router} />}
      </Flex>
    </Box>
  );
}

const MobileMenu = ({ hide, router }) => {
  useEffect(() => {
    router.events.on("routeChangeComplete", hide);
  }, []);

  return (
    <Container variant="modal">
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

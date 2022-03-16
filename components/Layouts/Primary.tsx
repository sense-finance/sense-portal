/** @jsxImportSource theme-ui */
import { Box, Flex, Close, Text } from "theme-ui";
import { lighten } from "@theme-ui/color";
import { useRouter } from "next/router";
import Link from "next/link";
import { useBreakpointIndex } from "@theme-ui/match-media";

import Icon from "../Icon";
import Header from "../Header";
import { getNetwork } from "@/lib/network";
import { SupportedNetworks, DEFAULT_NETWORK, BETA_BANNER_KEY } from "@/lib/constants";
import useStickyState from "@/lib/hooks/useStickyState";

type Props = {
  home?: boolean;
  showHeader?: boolean;
  showFooter?: boolean;
  pageBackground?: string;
};

function SidebarElement({ page, title, icon }) {
  const router = useRouter();

  return (
    <Box sx={{ overflow: "hidden" }}>
      <Link href={`/${getNetwork()}${page}`}>
        <Box
          sx={{
            p: 1,
            cursor: "pointer",
            transition: "color 0.1s ease",
            "&:hover": { color: router?.asPath?.includes(page) ? null : "text" },
            color: router?.asPath?.includes(page) ? "primary" : lighten("text", 0.2),
            fontWeight: router?.asPath?.includes(page) ? "semiBold" : "inherit",
          }}
        >
          <Flex sx={{ alignItems: "center" }}>
            <Box sx={{ p: "0.2rem", mr: "1.2rem", alignItems: "center" }}>
              <Icon name={icon} size={"2.0rem"} />
            </Box>
            <span
              sx={{
                color: "text",
                whiteSpace: "normal",
                fontFeatureSettings: "pnum",
                fontVariant: "proportional-nums",
                lineHeight: "2.0rem",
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

const BANNER_KEY = null;

export default function PrimaryLayout({
  children,
  home = false,
  showFooter = true,
  showHeader = true,
  pageBackground,
  ...props
}: React.PropsWithChildren<Props> & { sx?: any }): JSX.Element {
  const router = useRouter();
  const bpi = useBreakpointIndex();

  const isBrowser = typeof window !== "undefined";
  // @ts-ignore
  const supportedNetworkQuery = Object.values(SupportedNetworks).includes(router.query.network);
  // if there's a network in the url but it's not known or supported, switch to the default
  if (isBrowser && router.query.network && !supportedNetworkQuery) {
    router.replace(`/${DEFAULT_NETWORK}`);
  }

  const [showBanner, setShowBanner] = useStickyState(false, BANNER_KEY);

  const { pathname } = router;

  return (
    <div sx={{ background: pageBackground, backgroundColor: pageBackground ? undefined : "muted" }}>
      {/* Body */}
      <Flex
        sx={{
          mx: "auto",
          width: "100%",
          flexDirection: "column",
          minHeight: "100vh",
        }}
      >
        <Box
          as="main"
          sx={{
            width: "100%",
            flex: "1 1 auto",
            position: "relative",
          }}
        >
          <Box
            sx={{
              position: "relative",
              ml: "auto",
              // pl: "27.0rem", SIDEBAR
              minHeight: "100vh",
              // maxWidth: "169.0rem",
              // mx: 8,
            }}
          >
            <Header sx={{ pb: [4, 5] }} />

            {showBanner && ["/[network]/rates", "/[network]/fixed", "/[network]/pool"].includes(pathname) ? (
              <div>
                <Flex sx={{ justifyContent: "center", zIndex: 1, position: "relative" }}>
                  <Flex
                    sx={{
                      backgroundColor: "background",
                      border: "0.1rem solid",
                      borderColor: "border",
                      boxShadow: "lightPrimary",
                      position: "relative",
                      borderRadius: "small",
                      width: "100%",
                      p: 5,
                      py: 6,
                      mx: [2, 5, 5, 9],
                      mt: 5,
                    }}
                  >
                    <Close
                      sx={{
                        position: "absolute",
                        color: "text",
                        right: 2,
                        top: 2,
                        cursor: "pointer",
                        "&:hover": { cursor: "pointer", backgroundColor: "muted" },
                      }}
                      aria-label="close"
                      onClick={() => setShowBanner(false)}
                    />
                    <Text sx={{ fontSize: 3 }}>
                      Welcome to the Sense Portal Beta! Please connect your MetaMask up to Görli and head over
                      to the{" "}
                      <Link href={`/${getNetwork()}/faucet`}>
                        <a onClick={() => setShowBanner(false)}>faucet</a>
                      </Link>{" "}
                      page to collect testnet tokens.
                    </Text>
                  </Flex>
                </Flex>
              </div>
            ) : null}

            <Flex
              sx={{
                minHeight: "calc(100vh - 7.5rem)",
                flexDirection: "column",
              }}
            >
              <Box sx={{ width: "100%", flex: "1 1 auto" }} {...props}>
                {children}
              </Box>

              {/* Footer */}
              <footer
                sx={{
                  pt: [6, 8],
                  pb: [3, 2],
                  px: 3,
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  backgroundColor: "inherit",
                  justifyContent: ["center", null],
                  color: "text",
                  fontSize: 2,
                }}
              >
                {bpi !== 0 ? <div sx={{ pl: 2, mr: 3, opacity: 0.5, fontSize: [2, 2] }}>v0.1</div> : null}
                <a
                  target="_blank"
                  href="https://discord.gg/krVGnQgSzG"
                  sx={{ variant: "links.nostyle" }}
                  rel="noreferrer"
                >
                  <Flex sx={{ mr: 3 }}>
                    <Icon name="discord" size={[4, 3]} />
                  </Flex>
                </a>
                <a
                  target="_blank"
                  href="https://twitter.com/senseprotocol"
                  sx={{ variant: "links.nostyle" }}
                  rel="noreferrer"
                >
                  <Flex sx={{ mr: 3 }}>
                    <Icon name="twitter" sx={{ fill: "#1DA1F2" }} size={[4, 3]} />
                  </Flex>
                </a>
                <a
                  target="_blank"
                  href="https://medium.com/sensefinance"
                  sx={{ variant: "links.nostyle" }}
                  rel="noreferrer"
                >
                  <Flex>
                    <Icon name="medium" size={[4, 3]} />
                  </Flex>
                </a>

                {bpi !== 0 ? (
                  <>
                    <div sx={{ mx: "auto" }} />
                    <div sx={{ p: 2, fontSize: [1, 2] }}>© 2022 Sense Finance</div>
                  </>
                ) : null}
              </footer>
            </Flex>
          </Box>

          {/* left-side SIDEBAR (think stripe dashboard) */}
          {/* <Box
            sx={{
              bottom: 0,
              justifyContent: "flex-end",
              padding: "1.3rem 1.2rem 2.0rem 2.0rem",
              position: "fixed",
              top: 0,
              width: "27.0rem",
              backgroundColor: "backgroundSecondary",
              borderRight: "0.1rem solid #e3e8ed",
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
                  <Switch label="Viewing test data" defaultChecked sx={{ fontWeight: "0.2rem" }} />
                </Box>
              </Flex>
            </Flex>
          </Box> */}
        </Box>
      </Flex>
    </div>
  );
}

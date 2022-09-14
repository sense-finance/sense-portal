import { useReducer } from "react";
import { toast } from "react-hot-toast";
import { Link, Text, Heading, Flex, Spinner, useThemeUI } from "theme-ui";
import { useRouter } from "next/router";

import useAccountsStore from "@/stores/accounts";
import { formatNetworkName } from "@/lib/network";
import { SupportedNetworks } from "@/lib/constants";
import Button from "@/components/Button";
import PrimaryLayout from "@/components/Layouts/Primary";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Custom404 from "@/pages/404";
import { renderMsgWithTooltip } from "@/lib/notification-utils";

const FAUCET_NETWORKS = ["eth-localhost", "eth-goerli"];

export default function Faucet(): JSX.Element {
  const router = useRouter();
  const { currentAccount } = useAccountsStore();
  const [isLoading, toggleIsLoading] = useReducer((prev) => !prev, false);
  const { network } = router.query;
  const { theme } = useThemeUI();

  async function handleMint() {
    toggleIsLoading();
    try {
      const res = await fetch(`/api/v0.1/faucet/${network}`, {
        method: "post",
        body: currentAccount?.address,
      });
      if (res.status === 200) {
        toast.success("Successfully minted tokens!");
      } else {
        const body = await res.json();
        toast.error(renderMsgWithTooltip(`Failed to mint tokens.`, body.message));
      }
    } catch (e) {
      toast.error(renderMsgWithTooltip(`Failed to mint targets.`, e));
    }

    toggleIsLoading();
  }

  if (!router.isReady) {
    return (
      <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <Spinner
          size={80}
          sx={{
            alignSelf: "center",
            mr: 2,
          }}
        />
      </Flex>
    );
  }

  return typeof network === "string" && FAUCET_NETWORKS.includes(network) ? (
    <ErrorBoundary>
      <PrimaryLayout pageBackground={theme?.rawColors?.gradientBackground as string | undefined}>
        <Flex
          sx={{
            maxWidth: "100rem",
            width: "100%",
            mx: "auto",
            mt: 3,
            alignItems: "center",
            flexDirection: "column",
          }}
        >
          <Heading>{formatNetworkName(network as SupportedNetworks)} Faucet</Heading>

          <Text sx={{ textAlign: "center", color: "highlightNeutral" }}>
            Get some {formatNetworkName(network as SupportedNetworks)} ETH from faucets (
            <Link
              href="https://faucet.paradigm.xyz/"
              target="_blank"
              rel="noreferrer"
              sx={{
                variant: "links.nostyle",
                color: "primary",
                display: "inline-block",
                "&:hover": {
                  color: "mutedPrimary",
                },
              }}
            >
              https://faucet.paradigm.xyz/
            </Link>{" "}
            or{" "}
            <Link
              href="https://faucets.chain.link/"
              target="_blank"
              rel="noreferrer"
              sx={{
                variant: "links.nostyle",
                color: "primary",
                display: "inline-block",
                "&:hover": {
                  color: "mutedPrimary",
                },
              }}
            >
              https://faucets.chain.link/
            </Link>
            ).
            <br />
            Fund your wallet with cDAI, DAI, USDC, cUSDC, cUSDT, and USDT for testing.
            <br />
            You can claim from the faucet once every 24 hours.
          </Text>

          <Button
            variant="primaryLarge"
            sx={{ maxWidth: "40rem", mt: 4 }}
            disabled={isLoading}
            loading={isLoading}
            onClick={handleMint}
          >
            Mint
          </Button>
          {isLoading && (
            <Text sx={{ pt: 5, textAlign: "center", color: "mutedNeutral" }}>
              It will show up in your wallet soon, feel free to leave the page.
            </Text>
          )}
        </Flex>
      </PrimaryLayout>
    </ErrorBoundary>
  ) : (
    <Custom404 />
  );
}

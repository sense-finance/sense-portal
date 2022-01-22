/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box } from "theme-ui";
import { useSWRConfig } from "swr";

import { dayjs } from "@/lib/dayjs";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { Claim } from "@/types/models";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";

import globalLog from "@/lib/logger";
const log = globalLog.getLogger("CollectClaimDialog.tsx");

interface CollectClaimDialogProps extends GeneralPositionDialogProps {
  claim: Claim;
}

export default function CollectClaimDialog({ claim, ...props }: CollectClaimDialogProps): JSX.Element {
  const { address } = claim;
  const { targetName: target, underlyingName: underlying, maturity } = claim.series;
  const [isCollectPending, toggleIsCollectPending] = React.useReducer((prevPending) => !prevPending, false);

  const { mutate } = useSWRConfig();
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const track = useTransactionsStore((state) => state.track);
  const handleCollect = async () => {
    toggleIsCollectPending();

    track(
      async () => {
        const claim = await getContractByAddressAndAbi(address, "Claim", true);
        return claim.collect();
      },
      `Collect yield from ${target} Claims.`,
      `Unable to collect yield.`,
      {
        mined: () => {
          mutate("positions");
          mutate(`${userAccount?.address}/positions/${target}`);
        },
        error: (error) =>
          log.error(`Error when trying to collect yield from claims: ${JSON.stringify(error)}`),
        finally: toggleIsCollectPending,
      }
    );
  };

  const isMatured = dayjs().unix() >= maturity.unix();
  const additionalDescription = !isMatured
    ? ` Your Claim tokens are unaffected and could continue to accrue yield until ${maturity.toString()}.`
    : "";
  const description = `Collect past yield from Claims and receive ${
    claim.accruedYieldInTarget ?? "N/A"
  } ${target}, valued at ${claim.accruedYieldInUnderlying ?? "N/A"} ${underlying}.${additionalDescription}`;

  const isWalletConnected = !!userAccount;
  const defaultButtonText = `Collect yield from ${target} Claims`;
  const buttonText = !isWalletConnected ? `Connect your wallet to collect yield` : defaultButtonText;
  const title = `Collect yield from ${target} Claims`;

  return (
    <PositionDialog {...props} position={claim} title={title} description={description}>
      <Box sx={{ mt: 3 }}>
        <Button
          variant="primaryLarge"
          loading={isCollectPending}
          onClick={handleCollect}
          sx={{ mt: 4, textTransform: "capitalize" }}
        >
          {buttonText}
        </Button>
        <EtherscanLink address={address} />
      </Box>
    </PositionDialog>
  );
}

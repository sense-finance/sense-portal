/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box } from "theme-ui";
import { Claim } from "@/types/models";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";

import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { mutate } from "swr";

interface CollectClaimDialogProps extends GeneralPositionDialogProps {
  claim: Claim;
}

export default function CollectClaimDialog({ claim, ...props }: CollectClaimDialogProps): JSX.Element {
  const { target, address, maturity } = claim;
  const [isCollectPending, toggleIsCollectPending] = React.useReducer((prevPending) => !prevPending, false);
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const track = useTransactionsStore((state) => state.track);
  const handleCollect = async () => {
    toggleIsCollectPending();

    track(
      async () => {
        const claim = await getContractByAddressAndAbi(address, "Claim", true);
        return claim.collect();
      },
      `Collect yield from ${target} Claims`,
      {
        mined: () => mutate(`${target}/series/positions`),
        error: (error) => console.log(error),
        finally: toggleIsCollectPending,
      }
    );
  };

  const isWalletConnected = !!userAccount;
  const defaultButtonText = `Collect yield from ${target} Claims`;
  const buttonText = !isWalletConnected ? `Connect your wallet to collect yield` : defaultButtonText;
  const title = `Collect yield from ${target} Claims`;
  const description = `Collect past yield from ${target} Claims. Your Claim tokens are unaffected and could continue to accrue yield until ${maturity.toString()}`;

  return (
    <PositionDialog {...props} title={title} description={description}>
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

/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box } from "theme-ui";
import { useSWRConfig } from "swr";

import { dayjs } from "@/lib/dayjs";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { YT } from "@/types/models";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";

import globalLog from "@/lib/logger";
const log = globalLog.getLogger("CollectYTDialog.tsx");

interface CollectYTDialogProps extends GeneralPositionDialogProps {
  yt: YT;
}

export default function CollectYTDialog({ yt, ...props }: CollectYTDialogProps): JSX.Element {
  const { address } = yt;
  const { targetName: target, underlyingName: underlying, maturity } = yt.series;
  const [isCollectPending, toggleIsCollectPending] = React.useReducer((prevPending) => !prevPending, false);

  const { mutate } = useSWRConfig();
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const track = useTransactionsStore((state) => state.track);
  const handleCollect = async () => {
    toggleIsCollectPending();

    track(
      async () => {
        const yt = await getContractByAddressAndAbi(address, "YT", true);
        return yt.collect();
      },
      `Collect yield from ${target} YTs.`,
      `Unable to collect yield.`,
      {
        mined: () => {
          mutate(`${userAccount?.address}/positions/`);
          mutate(`${userAccount?.address}/positions/${target}`);
        },
        error: (error) => log.error(`Error when trying to collect yield from yts: ${JSON.stringify(error)}`),
        finally: toggleIsCollectPending,
      }
    );
  };

  const isMatured = dayjs().unix() >= maturity.unix();
  const additionalDescription = !isMatured
    ? ` Your YT tokens are unaffected and could continue to accrue yield until ${maturity.toString()}.`
    : "";
  const description = `Collect past yield from YTs and receive ${
    yt.accruedYieldInTarget ?? "N/A"
  } ${target}, valued at ${yt.accruedYieldInUnderlying ?? "N/A"} ${underlying}.${additionalDescription}`;

  const isWalletConnected = !!userAccount;
  const defaultButtonText = `Collect yield from ${target} YTs`;
  const buttonText = !isWalletConnected ? `Connect your wallet to collect yield` : defaultButtonText;
  const title = `Collect yield from ${target} YTs`;

  return (
    <PositionDialog {...props} position={yt} title={title} description={description}>
      <Box sx={{ mt: 3 }}>
        <Button
          variant="primaryLarge"
          disabled={isCollectPending}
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

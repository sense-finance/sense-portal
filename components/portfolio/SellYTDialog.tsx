/** @jsxImportSource theme-ui */
import * as React from "react";
import Skeleton from "react-loading-skeleton";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Flex, Grid, Heading, Text, Close } from "theme-ui";
import BigNumber from "bignumber.js";
import Image from "next/image";
import { useSWRConfig } from "swr";

import Input from "@/components/Input";
import Button from "@/components/Button";
import ExternalLink from "@/components/ExternalLink";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import { getContract } from "@/lib/contracts";
import { SwapKind, YT } from "@/types/models";
import { Addresses } from "@/components/pool/Shared";
import {
  useBigNumberInput,
  useImpliedRateChange,
  useSwapFromPTorYTPreview,
  useSwapToPTorYTPreview,
} from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers } from "@/lib/bignumber";
import { useAllowance, useBalance, useScale } from "@/lib/hooks";
import { MATURITY_FORMAT } from "@/lib/constants";
import globalLog from "@/lib/logger";
import * as PreviewTx from "@/components/PreviewTx";
import WithTooltip from "@/components/WithTooltip";
const log = globalLog.getLogger("SellYTDialog.tsx");

interface SellYTDialogProps {
  yt: YT;
}

export default function SellYTDialog({ yt, ...props }: SellYTDialogProps): JSX.Element {
  const { address, series } = yt;
  const { targetName: target, maturity } = series;

  const [isSwapPending, toggleIsSwapPending] = React.useReducer((prevPending) => !prevPending, false);
  const [ytAmount, ytAmountStr, onYTAmountChange, setYTAmount] = useBigNumberInput(new BigNumber(0));
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { balance: ytBalance, mutate: mutateYTBalance } = useBalance(address, userAddress);
  const { balance: targetBalance, mutate: mutateTargetBalance } = useBalance(series.target, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance({ address, name: "Yield Tokens from this series" }, userAddress);
  const { scale } = useScale(series);
  const { tokenOut: targetAmount, mutate: mutateSwapPreview } = useSwapFromPTorYTPreview(
    series?.pool,
    series,
    ytAmount,
    true
  );
  const underlyingAmount = scale && targetAmount?.times(scale);
  const handleMaxClick = () => setYTAmount(ytBalance);

  const { tokenOut: targetNeededToBuyPTs, mutate: mutateTargetPreview } = useSwapToPTorYTPreview(
    series.pool,
    series,
    ytAmount || new BigNumber(0),
    { address: series.target },
    false,
    SwapKind.GIVEN_OUT
  );
  const {
    impliedRateAfter,
    impliedRateBefore,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(
    series,
    series.pool,
    targetNeededToBuyPTs ?? new BigNumber(0),
    targetNeededToBuyPTs ? ytAmount.negated() : undefined,
    new BigNumber(0)
  );
  const track = useTransactionsStore((state) => state.track);

  const { mutate } = useSWRConfig();
  const handleSell = async () => {
    toggleIsSwapPending();
    const periphery = await getContract("Periphery", true);
    track(
      () =>
        periphery.swapYTsForTarget(yt.series.adapter, maturity.unix(), bnToEthers(ytAmount, series.decimals)),
      `Swap Yield Tokens for ${ytAmount} ${target}.`,
      `Sense was unable to swap Yield Tokens for ${ytAmount} ${target}.`,
      {
        mined: () => {
          mutateYTBalance();
          mutateTargetBalance();
          mutateSwapPreview();
          mutateTargetPreview();
          mutateImpliedRate();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${target}`);
        },
        error: (error) => log.error(`Error when selling Yield Tokens: ${JSON.stringify(error)}`),
        finally: toggleIsSwapPending,
      }
    );
  };

  const assetName = `sY-${target}`;

  const isWalletConnected = !!userAddress;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughLiquidity = targetAmount !== null;
  const enoughBalance = ytBalance && !ytAmount.isZero() && ytBalance.isGreaterThanOrEqualTo(ytAmount);
  const canSell =
    isWalletConnected && !showApprovalButton && enoughBalance && enoughLiquidity && !isSwapPending;

  const approveButtonText = isApprovalPending ? "Pending..." : `Approve spending your ${target} YTs`;

  const defaultButtonText = `Sell YTs for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${target} balance` : defaultButtonText;
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : balanceAwareButtonText;

  const amountButtonText = ytAmount.isZero() ? `Select a ${target} amount` : enoughLiquidityButtonText;

  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? [approveButtonText, handleApprove, isApprovalPending]
    : [!isWalletConnected ? `Connect your wallet to sell YTs` : amountButtonText, handleSell, !canSell];

  const title = `Sell YTs`;
  const description = (
    <>
      Sell <Image alt="" src="/images/tokens/yt.svg" width={12} height={12} /> YTs on Sense Space.{" "}
      <ExternalLink
        href="https://docs.sense.finance/docs/use-cases/#trading-future-yields"
        sx={{ color: "primary" }}
      >
        Read how
      </ExternalLink>
    </>
  );

  const bpi = useBreakpointIndex();

  return (
    <Dialog.Content
      aria-label="position dialog"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", width: "41.4rem" }),
        p: 4,
      }}
      {...props}
    >
      <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <div />
        <Text sx={{ fontSize: 3 }}>{title}</Text>
        <Dialog.Close asChild>
          <Close aria-label="close" sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }} />
        </Dialog.Close>
      </Flex>

      <Text sx={{ display: "block", fontSize: 0, textAlign: "center" }}>{description}</Text>

      <Heading
        as="h3"
        variant="styles.h3"
        sx={{
          mt: 3,
          color: "mutedNeutral",
        }}
      >
        Enter Amount
      </Heading>
      <Box mt={2}>
        <Input
          sx={{ pr: "9rem", pb: 5 }}
          variant="large"
          placeholder="0.0"
          value={ytAmountStr}
          onChange={onYTAmountChange}
          after={
            isWalletConnected ? (
              <div>
                Balance: {ytBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!ytBalance} onClick={handleMaxClick}>
                  MAX
                </Button>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          labelRight={target ? assetName : <Skeleton width={30} />}
        />
      </Box>

      <Heading
        as="h3"
        variant="styles.h3"
        sx={{
          mt: 3,
          color: "mutedNeutral",
        }}
      >
        Transaction Review
      </Heading>

      {enoughLiquidity && (
        <>
          <PreviewTx.Root sx={{ mt: 3 }}>
            <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
            <PreviewTx.Row
              title="YT Balance"
              oldValue={ytBalance}
              newValue={ytBalance?.minus(ytAmount)}
              unit={assetName}
            />
            <PreviewTx.Row
              title={`${series.targetName} Balance`}
              oldValue={targetBalance}
              newValue={targetAmount && targetBalance?.plus(targetAmount)}
              unit={series.targetName}
            />
            <PreviewTx.Row
              title={
                <WithTooltip content="The impact your trade has on the market APY of this Space pool">
                  Market APY
                </WithTooltip>
              }
              oldValue={impliedRateBefore?.dp(3)}
              newValue={impliedRateAfter?.dp(3)}
              unit="%"
              hideFullValue
              ignoreValueColor
            />
            {!yt.hasTransfers && (
              <PreviewTx.Row
                title="Avg Realized PnL"
                oldValue={
                  yt.sellPriceInUnderlying.eq(0)
                    ? new BigNumber(0)
                    : yt.sellPriceInUnderlying.div(yt.purchasePriceInUnderlying).minus(1).times(100)
                }
                newValue={
                  yt.sellPriceInUnderlying.eq(0) && underlyingAmount?.eq(0)
                    ? new BigNumber(0)
                    : underlyingAmount &&
                      yt.sellPriceInUnderlying
                        .plus(underlyingAmount)
                        .div(yt.purchasePriceInUnderlying)
                        .minus(1)
                        .times(100)
                }
                unit="%"
                hideFullValue
              />
            )}
          </PreviewTx.Root>
        </>
      )}

      <Box mt={4}>
        <Button
          variant="primaryLarge"
          loading={isSwapPending || isApprovalPending}
          onClick={buttonHandler}
          disabled={buttonDisabled}
          error={!enoughLiquidity}
        >
          {buttonText}
        </Button>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Addresses" value="addresses">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={[
                  { address, title: "Yield Token" },
                  { address: yt.series.pool.address, title: "Space Pool" },
                  { address: yt.series.target, title: "Target Token" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}

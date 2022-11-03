/** @jsxImportSource theme-ui */
import { useReducer } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Flex, Heading, Grid, Text, Close } from "theme-ui";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";

import TokenIcon from "@/components/TokenIcon";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import Tooltip from "@/components/Tooltip";
import Button from "@/components/Button";
import WithTooltip from "@/components/WithTooltip";
import IssuanceCap from "@/components/IssuanceCap";
import ExternalLink from "@/components/ExternalLink";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import * as PreviewTx from "@/components/PreviewTx";
import { PoolStat, DialogProps, SpaceName, Addresses } from "@/components/pool/Shared";
import { dayjs } from "@/lib/dayjs";
import {
  useAllowance,
  useBalance,
  useBigNumberInput,
  useSwapFee,
  useScale,
  usePoolLiquidity,
  useDepositLiquidityPreview,
  useTotalSupply,
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { AutoRoller } from "@/types/models";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers } from "@/lib/bignumber";
import { bigNumberKFormat, isNotNullable } from "@/lib/utils";
import globalLog from "@/lib/logger";
import { MATURITY_FORMAT, UNSET_MATURITY_IN_SECONDS } from "@/lib/constants";
import { Alert } from "@/components/Alert";
import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";

const log = globalLog.getLogger("DepositDialog.tsx");

interface DepositDialogProps extends Omit<DialogProps, "pool"> {
  pool: DialogProps["pool"] & { autoRoller: AutoRoller };
}

export default function DepositDialog({ pool, series, ...props }: DepositDialogProps): JSX.Element {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [targetAmount, targetAmountStr, handleTargetAmountChange, setTargetAmount] = useBigNumberInput();

  const {
    balance: targetBalance,
    decimals: targetDecimals,
    mutate: mutateTargetBalance,
  } = useBalance(series.target, userAddress);

  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance({ address: series.target, name: series.targetName }, userAddress, undefined, () =>
    getContractByAddressAndAbi(pool.autoRoller.id, "AutoRoller", true)
  );
  const [_isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const isPending = _isPending || isApprovalPending;

  const { totalSupply: arShareTotalSupply, mutate: mutateTotalSupply } = useTotalSupply(pool.autoRoller.id);
  const preview = useDepositLiquidityPreview(pool, series, targetAmount);
  const { balance: arShareBalance, mutate: mutateARShareBalance } = useBalance(
    pool.autoRoller.id,
    userAddress
  );
  const { targetInSwapFee, ptInSwapFee } = useSwapFee(pool);

  const handleMaxClick = () => setTargetAmount(targetBalance);

  const { mutate } = useSWRConfig();
  const track = useTransactionsStore((state) => state.track);
  const handleAddingLiquidity = async () => {
    toggleIsPending();

    log.debug(
      "Calling `autoRoller.deposit` with:",
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        assets: bnToEthers(targetAmount, targetDecimals).toString(),
        receiver: userAddress,
      })
    );

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.id, "AutoRoller", true);

    track(
      () => autoRollerContract.deposit(bnToEthers(targetAmount, targetDecimals), userAddress),
      `Add liquidity to the autoRoller ${series.targetName}-sAR with ${targetAmount} of ${series.targetName}.`,
      `Sense was unable to add liquidity to the autoRoller ${series.targetName}-sAR with ${targetAmount} of ${series.targetName}.`,
      {
        mined: () => {
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${series.targetName}`);
          mutate(`${userAddress}/history/swaps`);
          mutatePoolLiquidity();
          mutateTargetBalance();
          mutateARShareBalance();
          mutateTotalSupply();
        },
        error: (error) => log.error(`Error on add liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const isWalletConnected = !!userAddress;
  const needsApproval = allowance?.isEqualTo(0) && isWalletConnected;
  const notEnoughBalance = !!targetBalance?.lt(targetAmount);
  const [defaultButtonText, buttonHandler, defaultButtonDisabled] = needsApproval
    ? [`Approve spending your ${series.targetName}`, handleApprove, false]
    : [
        "Add Liquidity",
        handleAddingLiquidity,
        targetAmount.isZero() || !targetBalance || notEnoughBalance || isPending,
      ];

  const issuanceFeeRate = series.issuanceFee.times(100).toFixed(2);
  const now = dayjs();
  const isMatured = now.unix() >= series.maturity.unix();

  const {
    targetBalance: poolTargetBalance,
    ptBalance: poolPTBalance,
    mutate: mutatePoolLiquidity,
  } = usePoolLiquidity(series, pool);
  const { scale } = useScale(series);
  const targetForIssuance =
    scale &&
    poolPTBalance &&
    poolTargetBalance &&
    targetAmount?.times(
      poolPTBalance.div(
        scale.times(new BigNumber(1).minus(series.issuanceFee)).times(poolTargetBalance).plus(poolPTBalance)
      )
    );

  const { balance: adapterTargetBalance } = useBalance(series.target, series.adapter);
  const exceedsIssuanceCap =
    series.guarded &&
    series.cap &&
    targetForIssuance &&
    targetForIssuance.plus(adapterTargetBalance ?? new BigNumber(0)).gt(series.cap);

  const buttonText = isMatured
    ? "Series Past Maturity"
    : exceedsIssuanceCap
    ? "Exceeds Issuance Cap"
    : notEnoughBalance
    ? "Not enough balance"
    : defaultButtonText;

  const buttonDisabled = defaultButtonDisabled || isPending || notEnoughBalance || exceedsIssuanceCap;

  const newARShareBalance = preview.shares && arShareBalance?.plus(preview.shares);
  const currentRelativeShare =
    arShareBalance && arShareTotalSupply && !arShareTotalSupply.isZero()
      ? arShareBalance.div(arShareTotalSupply).times(100)
      : new BigNumber(0);
  const previewTotalSupply = preview.shares && arShareTotalSupply?.plus(preview.shares);
  const newRelativeShare =
    newARShareBalance && previewTotalSupply
      ? newARShareBalance.div(previewTotalSupply).times(100)
      : currentRelativeShare;

  const previews = [
    {
      key: "AR Share Balance",
      title: "AR Share Balance",
      unit: `${series.targetName}-sAR`,
      oldValue: arShareBalance,
      newValue: newARShareBalance,
    },
    {
      key: "Relative Share",
      title: "Relative Share",
      unit: "%",
      oldValue: currentRelativeShare,
      newValue: newRelativeShare,
    },
    {
      key: "Target Balance",
      title: `${series.targetName} Balance`,
      unit: series.targetName,
      oldValue: targetBalance,
      newValue: targetBalance?.minus(targetAmount) ?? new BigNumber(0),
    },
  ].filter(isNotNullable);

  const bpi = useBreakpointIndex();

  return (
    <Dialog.Content
      aria-label="Add Liquidity"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", width: "41.4rem" }),
        p: 4,
      }}
      {...props}
    >
      <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <Icon data-testid="auto-roller-icon" name="auto-roller" size="2.8rem" sx={{ color: "text" }} />
        <Text sx={{ fontSize: 3 }}>Add Liquidity</Text>
        <Dialog.Close asChild>
          <Close aria-label="close" sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }} />
        </Dialog.Close>
      </Flex>

      <Text sx={{ display: "block", fontSize: 0, textAlign: "center" }}>
        Add liquidity to the{" "}
        <SpaceName
          targetName={series.targetName}
          size={1.5}
          mr={1}
          fontSize={0}
          sx={{ mt: 3, display: "inline-flex", alignItems: "baseline" }}
        />{" "}
        Auto-roller Pool and earn a principally protected variable yield in {series.underlyingName} terms.{" "}
        <ExternalLink
          href="https://docs.sense.finance/docs/use-cases/#providing-liquidity"
          sx={{ color: "primary" }}
        >
          Read how
        </ExternalLink>
      </Text>

      <IssuanceCap series={series} sx={{ mt: 4 }} />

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
          disabled={isPending && needsApproval}
          labelRight={
            <Flex sx={{ alignItems: "center" }}>
              <TokenIcon
                token={getTargetUnderlying(series.targetName) || series.targetName}
                protocol={getTickerMetadata(series.targetName)?.icon}
                scale={2}
              />
              <Text sx={{ pl: 2, fontSize: 2, fontWeight: "body" }}>{series.targetName}</Text>
            </Flex>
          }
          after={
            isWalletConnected ? (
              <div>
                Balance: {targetBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!targetBalance} onClick={handleMaxClick}>
                  MAX
                </Button>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          value={targetAmountStr}
          onChange={handleTargetAmountChange}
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
      {isWalletConnected && !needsApproval ? (
        <Flex sx={{ pt: 2, gap: 2, flexWrap: "wrap" }}>
          <PreviewTx.Root sx={{ gridTemplateColumns: "1fr 20rem auto auto" }}>
            {previews.map((row) => (
              <PreviewTx.Row
                key={row.key}
                oldValue={row.oldValue}
                newValue={row.newValue}
                title={row.title}
                unit={row.unit}
              />
            ))}
          </PreviewTx.Root>
        </Flex>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>
            {needsApproval ? `Authorize Sense to use your ${series.targetName}` : "Connect your wallet"}
          </Text>
        </Flex>
      )}

      {exceedsIssuanceCap && (
        <Alert title="Exceeds issuance cap" variant="error" sx={{ mt: 2 }}>
          Your transaction would fail since Sense is currently under a guarded launch. Consider reducing the
          amount of tokens in.
        </Alert>
      )}

      <Box mt={4}>
        <Button
          variant="primaryLarge"
          onClick={buttonHandler}
          disabled={buttonDisabled}
          loading={isPending}
          error={exceedsIssuanceCap}
        >
          {buttonText}
        </Button>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Stats" value="stats">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <PoolStat
                title="TVL"
                value={
                  pool.tvl === null ? (
                    `N/A`
                  ) : pool.tvl ? (
                    `$${bigNumberKFormat(pool.tvl)}`
                  ) : (
                    <Skeleton width={50} />
                  )
                }
              />
              {!series.maturity.isSame(UNSET_MATURITY_IN_SECONDS) && (
                <PoolStat
                  title={
                    <WithTooltip content="Maturity is the date (00:00 UTC) that Spaces' Principal Tokens mature, after which Space LPs can exit their liquidity position with principal protection.">
                      Maturity
                    </WithTooltip>
                  }
                  value={series.maturity.format(MATURITY_FORMAT)}
                />
              )}
              <PoolStat
                title={
                  <WithTooltip content="Cooldown is the period of time after which a settled auto-roller can be rolled. During cooldown, liquidity providers can redeem their liquidity into target without slippage.">
                    Cooldown
                  </WithTooltip>
                }
                value={dayjs.duration(pool.autoRoller.cooldown.valueOf()).humanize()}
              />
              <PoolStat
                title={
                  <WithTooltip
                    content={
                      <>
                        The swap fee of Space.
                        <br />
                        <br />
                        This fee is deduced from the amount of future yield implied by a Principal Token,{" "}
                        <strong>NOT</strong> the volume of a trade.
                        <br />
                        <br />
                        For example, let&apos;s assume a fee of ~5%. Before a trade, the Principal Token price
                        implies a 10% fixed APY, then when a trade occurs, the effective price of the
                        Principal Token will imply 9.47% APY, or approximately 95% of 10% (0.95 * 10 = 9.5).
                        <br />
                        <br />
                        (example used from pg 11 in yieldspace white paper)
                      </>
                    }
                  >
                    Swap Fee on Yield
                  </WithTooltip>
                }
                value={
                  <>
                    <Tooltip content={`Fee levied on yield when ${series.targetName} is sold`}>
                      {targetInSwapFee?.times(100).toFormat(2)}%
                    </Tooltip>{" "}
                    /{" "}
                    <Tooltip content="Fee levied on yield when Principal Tokens are sold">
                      {ptInSwapFee?.times(100).toFormat(2)}%
                    </Tooltip>
                  </>
                }
              />
              <PoolStat
                title={
                  <WithTooltip content="The issuance fee is the fee charged when users issue new PTs and YTs for a series, and they are awarded to whomever settles that series. The purpose of the issuance fee is to incentivize proactive series sponsorship.">
                    Issuance Fee
                  </WithTooltip>
                }
                value={`${issuanceFeeRate}%`}
              />
            </Grid>
          </Accordion.Item>
          <Accordion.Item title="Addresses" value="addresses" sx={{ pt: 3 }}>
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={[
                  { address: pool.autoRoller.id, title: "Auto Roller" },
                  { address: pool.address, title: "Space Pool" },
                  { address: series.target, title: "Target Token" },
                  { address: series.pt, title: "Principal Token" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}

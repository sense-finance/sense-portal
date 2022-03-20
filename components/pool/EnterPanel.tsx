/** @jsxImportSource theme-ui */
import { useState, useReducer } from "react";
import { Box, Link, Flex, Heading, Grid, Label, Switch, Text } from "theme-ui";
import NextLink from "next/link";
import { TabPanel } from "@reach/tabs";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";
import { dayjs } from "@/lib/dayjs";
import { ethers } from "ethers";

import TokenSelector from "@/components/TokenSelector";
import InfoBox from "@/components/InfoBox";
import Input from "@/components/Input";
import Tooltip from "@/components/Tooltip";
import Button from "@/components/Button";
import PreviewTx from "@/components/PreviewTx";
import { TxSettings } from "@/components/TxSettings";
import { PoolStat } from "@/components/pool/Shared";
import WithTooltip from "@/components/WithTooltip";
import IssuanceCap from "@/components/IssuanceCap";
import {
  useAllowance,
  useBalance,
  useBigNumberInput,
  useTotalSupply,
  useWalletBalances,
  useScale,
  useAddLiquidityPreview,
  useSwapFee,
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { Pool, SeriesInitialized } from "@/types/models";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers } from "@/lib/bignumber";
import { bigNumberKFormat } from "@/lib/utils";
import globalLog from "@/lib/logger";
import { getRatesDetailPath } from "@/lib/router";
import { DEFAULT_SLIPPAGE } from "@/lib/constants";

const log = globalLog.getLogger("EnterPanel.tsx");

function enterCopy(series: SeriesInitialized): JSX.Element {
  return (
    <>
      <strong>This Zap will:</strong>
      <br />
      <ol sx={{ pl: 3, my: 0, "& li": { my: 2 } }}>
        <li>
          Split up your {series.targetName} or {series.underlyingName} into two parts.
        </li>
        <li>
          Deposit one part of {series.targetName} or {series.underlyingName} into Sense and issue Principal
          Tokens & Yield Tokens.
        </li>
        <li>
          Deposit another part of {series.targetName} or {series.underlyingName} and freshly minted Principal
          Tokens into Space.
        </li>
        <li>(Optional) Sell Yield Tokens.</li>
      </ol>
    </>
  );
}

interface PanelProps {
  pool: Pool & { tvl?: BigNumber };
  series: SeriesInitialized;
  onDismiss: () => void;
}

export default function EnterPanel({ pool, series, onDismiss }: PanelProps): JSX.Element {
  const [sellYTs, setSellYTs] = useState(false);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(1);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  function onTokenChange(token: string) {
    const i = tokens.findIndex((t) => t.value === token);
    if (i !== -1) setSelectedTokenIdx(i);
  }

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const [
    selectedTokenAmount,
    selectedTokenAmountStr,
    handleSelectedTokenAmountChange,
    setSelectedTokenAmount,
  ] = useBigNumberInput(new BigNumber(0));
  // The possible options for tokens are always a tuple of [target, underlying].
  // Rationale: we want to easily switch between them.
  const { balances, mutate: mutateBalances } = useWalletBalances(
    [series.targetName, series.underlyingName],
    userAccount?.address
  );

  const tokens = [
    {
      name: series.targetName,
      address: series.target,
      value: series.target,
      balance: balances?.[series.targetName].balance,
      decimals: series.decimals,
    },
    {
      name: series.underlyingName,
      address: series.underlying,
      value: series.underlying,
      balance: balances?.[series.underlyingName].balance,
      decimals: balances?.[series.underlyingName].decimals,
    },
  ];
  const selectedToken = tokens[selectedTokenIdx];
  const liquidityFromTarget = selectedToken.address === series.target;
  const {
    balance: ytBalance,
    decimals: ytDecimals,
    mutate: mutateYTsBalance,
  } = useBalance(series.yt, userAccount);
  const { allowance, mutate: mutateAllowance } = useAllowance(selectedToken.address, userAccount);

  const {
    balance: lpShareBalance,
    decimals: lpShareDecimals,
    mutate: mutateLPShareBalance,
  } = useBalance(pool.address, userAccount);
  const { scale } = useScale(series);
  const { totalSupply: lpShareTotalSupply } = useTotalSupply(pool.address);
  const { targetInSwapFee, zeroInSwapFee } = useSwapFee(pool);

  const {
    targetAmount,
    issuedYTsAmount,
    lpShareAmount,
    mutate: mutateLiquidityPreview,
  } = useAddLiquidityPreview(
    pool,
    series,
    allowance?.isZero() ? new BigNumber(0) : selectedTokenAmount,
    selectedToken,
    { sellYTs }
  );
  const underlyingAmount = scale && targetAmount?.times(scale);
  const oldRelativeShare =
    lpShareBalance && lpShareTotalSupply && !lpShareTotalSupply.isZero()
      ? lpShareBalance.div(lpShareTotalSupply).times(100)
      : new BigNumber(0);
  const relativeShareDelta =
    lpShareAmount && lpShareTotalSupply
      ? lpShareTotalSupply.isZero()
        ? new BigNumber(100)
        : lpShareAmount.div(lpShareTotalSupply).times(100)
      : new BigNumber(0);
  const newRelativeShare = BigNumber.min(oldRelativeShare.plus(relativeShareDelta), 100);
  const newLPShareBalance = lpShareBalance?.plus(lpShareAmount ?? new BigNumber(0));
  const newYTBalance = ytBalance?.plus(issuedYTsAmount ?? new BigNumber(0));
  const newSelectedTokenAmount = selectedToken?.balance
    ?.minus(selectedTokenAmount)
    .plus((selectedToken.address === series.target ? targetAmount : underlyingAmount) ?? new BigNumber(0));
  const issuanceFeeRate = series.issuanceFee.times(100).toFixed(2);

  const handleMaxClick = () => setSelectedTokenAmount(selectedToken.balance);
  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => setSellYTs(e.target.checked);

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsPending();

    const selectedTokenContract = await getContractByAddressAndAbi(selectedToken.address, "Token", true);
    const peripheryContract = await getContract("Periphery");

    track(
      () => selectedTokenContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      `Authorize Sense to spend ${selectedToken.name}.`,
      `Unable to authorize Sense to spend ${selectedToken.name}.`,
      {
        mined: () => mutateAllowance(),
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const { mutate } = useSWRConfig();
  const handleAddingLiquidity = async () => {
    if (!lpShareAmount) return log.error("couldn't add liquidity: unknown amount of lp shares out");

    toggleIsPending();

    const lpSharesExpected = lpShareAmount.times(1 - slippage / 100);
    const minBptOut = bnToEthers(lpSharesExpected, series.decimals);

    log.debug(
      "Calling `Periphery.addLiquidity*` with:",
      JSON.stringify({
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        amount: bnToEthers(selectedTokenAmount, selectedToken.decimals).toString(),
        mode: sellYTs ? "sell yts" : "hodl yts",
      })
    );

    const peripheryContract = await getContract("Periphery", true);
    const addLiquidity = liquidityFromTarget
      ? peripheryContract.addLiquidityFromTarget
      : peripheryContract.addLiquidityFromUnderlying;

    track(
      () =>
        addLiquidity(
          series.adapter,
          series.maturity.unix(),
          bnToEthers(selectedTokenAmount, selectedToken.decimals),
          sellYTs ? 0 : 1,
          // This final param is `minBptOut`, which is a guard where we can ensure users don't get fewer BPT
          // back than they might expect (imagine a sandwhich attack where
          // someone makes a big deposit moments before the `addLiquidity` goes through).
          minBptOut
        ),
      `Add liquidity to the pool sP-${series.targetName} - ${series.targetName} with ${selectedTokenAmount} of ${selectedToken.name}.`,
      `Sense was unable to add liquidity to the pool sP-${series.targetName} - ${series.targetName} with ${selectedTokenAmount} of ${selectedToken.name}.`,
      {
        mined: () => {
          mutate(`${userAccount?.address}/positions/`);
          mutate(`${userAccount?.address}/positions/${series.targetName}`);
          mutateBalances();
          mutateYTsBalance(newYTBalance && ytDecimals && [newYTBalance, ytDecimals]);
          mutateLPShareBalance(newLPShareBalance && lpShareDecimals && [newLPShareBalance, lpShareDecimals]);
          mutateLiquidityPreview();
          mutate(`${userAccount?.address}/history/swaps`);
        },
        error: (error) => log.error(`Error on add liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const [buttonTextBeforeMaturity, buttonHandler, buttonDisabledBeforeMaturity] = showApprovalButton
    ? ["Approve", handleApprove, false]
    : [
        "Add Liquidity",
        handleAddingLiquidity,
        selectedTokenAmount.isZero() ||
          !selectedToken.balance ||
          selectedToken.balance.isLessThan(selectedTokenAmount),
      ];

  const now = dayjs();
  const isMatured = now.unix() >= series.maturity.unix();
  const buttonText = isMatured ? "Series Past Maturity" : buttonTextBeforeMaturity;
  const buttonDisabled = isMatured || buttonDisabledBeforeMaturity || isPending;

  return (
    <TabPanel sx={{ pt: 5 }}>
      <Heading
        as="h4"
        variant="microHeading"
        sx={{
          color: "text",
          fontSize: 2,
          fontWeight: "body",
        }}
      >
        Earn yield by providing liquidity in the sP-{series.targetName} -{" "}
        <NextLink href={getRatesDetailPath(series.targetName)} passHref>
          <Link
            sx={{ variant: "links.nostyle", color: "primary", display: "inline-block", cursor: "pointer" }}
          >
            {series.targetName}
          </Link>
        </NextLink>{" "}
        Space AMM Pool.
      </Heading>
      <Heading
        as="h5"
        variant="microHeading"
        sx={{
          py: 2,
          color: "mutedNeutral",
          fontSize: 1,
          fontWeight: "body",
          display: "inline-block",
        }}
      >
        Hold your LP position until series maturity to be principally protected in {series.underlyingName}{" "}
        terms.
      </Heading>
      <Link
        href="https://medium.com/sensefinance/introducing-sense-space-85a949087209"
        target="_blank"
        rel="noreferrer"
        sx={{ pl: 1, variant: "links.nostyle", color: "primary", display: "inline-block", fontSize: 1 }}
      >
        Learn More.
      </Link>

      <Grid columns={2} gap={7} sx={{ py: 4, borderBottom: "0.1rem solid", borderBottomColor: "border" }}>
        <Flex sx={{ flexDirection: "column" }}>
          <InfoBox sx={{ fontSize: "1.2rem" }}>
            In a single transaction, your {series.underlyingName} or {series.targetName} will be converted
            into Space LP shares, and any extra {series.targetName}/YTs will be returned.
            <br />
            <br />
            <WithTooltip content={enterCopy(series)}>How does it work under the hood?</WithTooltip>
            <br />
            <br />
            <Link
              href="https://docs.sense.finance/docs/core-concepts/#sense-space-🌌"
              target="_blank"
              rel="noreferrer"
              sx={{ variant: "links.nostyle", color: "primary", display: "inline-block" }}
            >
              Learn More.
            </Link>
          </InfoBox>

          <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
            <div>
              <Switch id="sell-yts" onChange={handleCheckboxChange} />
            </div>
            <Label htmlFor="sell-yts" sx={{ fontSize: 1 }}>
              <WithTooltip
                side="right"
                content="If you’re a relatively large LP, consider not selling Yield Tokens in the same transaction, and rather sell Yield Tokens in chunks through numerous transactions."
              >
                Sell Yield Tokens in the same transaction?
              </WithTooltip>
            </Label>
          </Flex>
        </Flex>

        <Flex sx={{ flexDirection: "column" }}>
          <div>
            <Input
              sx={{ pr: "9rem", pb: 5 }}
              variant="large"
              placeholder="0.0"
              disabled={isPending && showApprovalButton}
              labelRight={
                <TokenSelector
                  value={selectedToken.value}
                  tokens={tokens}
                  onChange={onTokenChange}
                  sx={{ zIndex: 3 }}
                />
              }
              after={
                isWalletConnected ? (
                  <div>
                    Balance: {selectedToken.balance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                    <Button variant="link" disabled={!selectedToken.balance} onClick={handleMaxClick}>
                      MAX
                    </Button>
                  </div>
                ) : (
                  "Connect your wallet."
                )
              }
              value={selectedTokenAmountStr}
              onChange={handleSelectedTokenAmountChange}
            />
          </div>

          <IssuanceCap series={series} sx={{ mt: 4 }} />

          {isWalletConnected ? (
            <Flex sx={{ pt: 2, gap: 2, flexWrap: "wrap" }}>
              <PreviewTx
                sx={{ mt: 3, gridTemplateColumns: "1fr 20rem auto auto" }}
                previews={[
                  {
                    title: "LP Share Balance",
                    oldValue: lpShareBalance,
                    newValue: newLPShareBalance,
                  },
                  {
                    title: "Relative Share",
                    unit: "%",
                    oldValue: oldRelativeShare,
                    newValue: newRelativeShare,
                  },
                  sellYTs
                    ? {
                        title: `${selectedToken.name} Balance`,
                        unit: selectedToken.name,
                        oldValue: selectedToken.balance,
                        newValue: newSelectedTokenAmount,
                      }
                    : {
                        title: "YT Balance",
                        unit: `sY-${series.targetName}`,
                        oldValue: ytBalance,
                        newValue: newYTBalance,
                      },
                ]}
              />
            </Flex>
          ) : (
            <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
              <Text sx={{ fontSize: 2, color: "neutral" }}>Connect your wallet</Text>
            </Flex>
          )}
          {userAccount && <TxSettings sx={{ mt: 4 }} slippage={slippage} onSlippageChange={setSlippage} />}
        </Flex>
      </Grid>

      <Heading
        as="h5"
        variant="microHeading"
        sx={{
          mt: 4,
          color: "text",
          fontSize: 2,
          fontWeight: "body",
        }}
      >
        Stats
      </Heading>

      <Grid columns={2} sx={{ pt: 3, columnGap: 7, rowGap: 3 }}>
        <PoolStat
          title="TVL"
          value={
            pool.tvl === null ? `N/A` : pool.tvl ? `$${bigNumberKFormat(pool.tvl)}` : <Skeleton width={50} />
          }
        />
        <PoolStat
          title={
            <WithTooltip content="Maturity is the date (00:00 UTC) that Spaces' Principal Tokens mature, after which Space LPs can exit their liquidity position with principal protection.">
              Maturity
            </WithTooltip>
          }
          value={series.maturity.format("MMM Do, YYYY")}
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
                  implies a 10% fixed APY, then when a trade occurs, the effective price of the Principal
                  Token will imply 9.47% APY, or approximately 95% of 10% (0.95 * 10 = 9.5).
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
                {zeroInSwapFee?.times(100).toFormat(2)}%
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

      <Flex sx={{ mt: 7, justifyContent: "flex-end" }}>
        <Button variant="primaryOutline" onClick={onDismiss} sx={{ py: 1, px: 4 }}>
          Close
        </Button>

        <Button
          variant="primary"
          onClick={buttonHandler}
          disabled={buttonDisabled}
          loading={isPending}
          sx={{
            ml: 7,
            py: 1,
            px: 4,
          }}
        >
          {buttonText}
        </Button>
      </Flex>
    </TabPanel>
  );
}

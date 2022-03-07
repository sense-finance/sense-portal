/** @jsxImportSource theme-ui */
import { useState, useReducer } from "react";
import { Link, Flex, Heading, Text, Grid, Label, Switch } from "theme-ui";
import NextLink from "next/link";
import { TabPanel } from "@reach/tabs";
import useSWR, { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import InfoBox from "@/components/InfoBox";
import Input from "@/components/Input";
import Tooltip from "@/components/Tooltip";
import Icon from "@/components/Icon";
import Button from "@/components/Button";
import PreviewTx from "@/components/PreviewTx";
import { TxSettings } from "@/components/TxSettings";
import { PoolStat } from "@/components/pool/Shared";
import WithTooltip from "@/components/WithTooltip";
import { useAllowance, useBalance, useBigNumberInput, useScale, useTotalSupply } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { Pool, SeriesInitialized } from "@/types/models";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { ethersToBn, bnToEthers } from "@/lib/bignumber";
import { bigNumberKFormat } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import globalLog from "@/lib/logger";
import { DEFAULT_SLIPPAGE } from "@/lib/constants";

const log = globalLog.getLogger("ExitPanel.tsx");

function exitCopy(series: SeriesInitialized): JSX.Element {
  return (
    <>
      <strong>This Zap will:</strong>
      <br />
      <ol sx={{ pl: 3, my: 0, "& li": { my: 2 } }}>
        <li>Remove Principal Tokens & Target from this Space.</li>
        <li value="2">(a) Sell Principal Tokens for Target (if before maturity).</li>
        <li value="2">(b) Redeem Principal Tokens for Target (if after maturity).</li>
        <li>
          (Optional) Convert {series.targetName} to {series.underlyingName}
        </li>
      </ol>
    </>
  );
}

interface PanelProps {
  pool: Pool & { tvl?: BigNumber };
  series: SeriesInitialized;
  onDismiss: () => void;
}

export default function ExitPanel({ pool, series, onDismiss }: PanelProps): JSX.Element {
  const [liquidityToTarget, setLiquidityToTarget] = useState(false);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const [lpShareAmount, lpShareAmountStr, handleLPShareAmountShare, setLPShareAmount] = useBigNumberInput(
    new BigNumber(0)
  );

  const { scale } = useScale(series);
  const { allowance, mutate: mutateAllowance } = useAllowance(pool.address, userAccount);
  const {
    balance: targetBalance,
    decimals: targetDecimals,
    mutate: mutateTargetBalance,
  } = useBalance(series.target, userAccount);
  const {
    balance: underlyingBalance,
    decimals: underlyingDecimals,
    mutate: mutateUnderlyingBalance,
  } = useBalance(series.underlying, userAccount);
  const {
    balance: lpShareBalance,
    decimals: lpShareDecimals,
    mutate: mutateLPShareBalance,
  } = useBalance(pool.address, userAccount);
  const { totalSupply: lpShareTotalSupply } = useTotalSupply(pool.address);

  const { data: liquidityCallData, mutate: mutateLiquidityData } = useSWR(
    lpShareAmount.isZero() || lpShareBalance?.isZero() || allowance?.isZero()
      ? null
      : `${pool.address}/remove-liquidity/${lpShareAmountStr}/${liquidityToTarget}`,
    async () => {
      const peripheryContract = await getContract("Periphery", true);
      const removeLiquidity = liquidityToTarget
        ? peripheryContract.callStatic.removeLiquidityToTarget
        : peripheryContract.callStatic.removeLiquidityToUnderlying;

      log.debug(
        "Calling `Periphery.removeLiquidity*` with:",
        JSON.stringify({
          adapter: series.adapter,
          maturity: series.maturity.unix(),
          amount: bnToEthers(lpShareAmount, pool.decimals).toString(),
          minAmountsOut: [0, 0],
          minAccepted: 0,
        })
      );
      // TODO: handle `removeLiquidity` when it return a `zBal` (PT balance) as well,
      // which occurs when the Series is past maturity and the Periphery is unable to redeem the Principal Tokens it removes from the pool.
      // This is an edge case and will only happen when principal redemption is "restricted".
      const { uBal, tBal } = await removeLiquidity(
        series.adapter,
        series.maturity.unix(),
        bnToEthers(lpShareAmount, pool.decimals).toString(),
        // Since we are using this to know the amount we're getting, these can be dummy values.
        // More info here:
        // https://github.com/balancer-labs/docs-developers/blob/main/resources/joins-and-exits/pool-exits.md#minamountsout
        [0, 0],
        0
      );

      const res = {
        targetAmount: ethersToBn(liquidityToTarget ? tBal : 0, series.decimals),
        underlyingAmount: ethersToBn(liquidityToTarget ? 0 : uBal, underlyingDecimals?.toNumber()),
      };
      log.debug(
        "`Periphery.removeLiquidity*` returned:",
        JSON.stringify({
          underlyingAmount: res.underlyingAmount.toString(),
          targetAmount: res.targetAmount.toString(),
        })
      );
      return res;
    }
  );
  const { targetAmount, underlyingAmount } = liquidityCallData || {};

  const handleMaxClick = () => setLPShareAmount(lpShareBalance);
  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setLiquidityToTarget(e.target.checked);

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsPending();

    const poolContract = await getContractByAddressAndAbi(pool.address, "Token", true);
    const peripheryContract = await getContract("Periphery");

    track(
      () => poolContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      `Authorize Sense to spend LP Shares of pool sP-${series.targetName} - ${series.targetName}.`,
      `Unable to authorize Sense to spend LP Shares of sP-${series.targetName} - ${series.targetName}.`,
      {
        mined: () => mutateAllowance(),
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const { mutate } = useSWRConfig();
  const handleRemovingLiquidity = async () => {
    if (!lpShareTotalSupply) return log.error("couldn't remove liquidity: missing total supply");
    if (!scale) return log.error("couldn't remove liquidity: missing scale");
    if (!targetAmount || !underlyingAmount)
      return log.error("couldn't remove liquidity: unknown amount of target or underlying out");
    toggleIsPending();
    const vault = await getContract("Vault");
    const { balances, tokens } = await vault.getPoolTokens(pool.poolId);
    const ptIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.pt.toLowerCase());
    const ptBalance = ethersToBn(balances[ptIndex], series.decimals);
    const ytBalance = ethersToBn(balances[1 - ptIndex], series.decimals);
    const shareRemoved = lpShareAmount.div(lpShareTotalSupply);
    const tExpected = shareRemoved.times(ytBalance);
    const ptExpected = shareRemoved.times(ptBalance);

    const minAmountsOut: ethers.BigNumber[] = [];
    minAmountsOut[ptIndex] = bnToEthers(ptExpected.times(1 - slippage / 100), series.decimals);
    minAmountsOut[1 - ptIndex] = bnToEthers(tExpected.times(1 - slippage / 100), series.decimals);
    const ptExpectedFromSwap = liquidityToTarget
      ? targetAmount.minus(tExpected).times(1 - slippage / 100)
      : underlyingAmount
          .div(scale)
          .minus(tExpected)
          .times(1 - slippage / 100);
    const minAccepted = bnToEthers(ptExpectedFromSwap, series.decimals);
    const lpAmount = bnToEthers(lpShareAmount, pool.decimals);

    log.debug(
      "Calling `Periphery.removeLiquidity*` with:",
      JSON.stringify({
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        amount: lpAmount.toString(),
        minAmountsOut: minAmountsOut.map((m) => m.toString()),
        minAccepted: minAccepted.toString(),
      })
    );

    const peripheryContract = await getContract("Periphery", true);
    const removeLiquidity = liquidityToTarget
      ? peripheryContract.removeLiquidityToTarget
      : peripheryContract.removeLiquidityToUnderlying;

    track(
      () => removeLiquidity(series.adapter, series.maturity.unix(), lpAmount, minAmountsOut, minAccepted),
      `Remove liquidity from the pool sP-${series.targetName} - ${series.targetName}.`,
      `Sense was unable to remove liquidity from the pool sP-${series.targetName} - ${series.targetName}.`,
      {
        mined: () => {
          mutate("positions");
          mutate(`${userAccount?.address}/positions/${series.targetName}`);
          mutateTargetBalance(newTargetBalance && targetDecimals && [newTargetBalance, targetDecimals]);
          mutateUnderlyingBalance(
            newUnderlyingBalance && underlyingDecimals && [newUnderlyingBalance, underlyingDecimals]
          );
          mutateLPShareBalance(newLPShareBalance && lpShareDecimals && [newLPShareBalance, lpShareDecimals]);
          mutateLiquidityData();
          mutate(`${userAccount?.address}/history/swaps`);
        },
        error: (error) => log.error(`Error on remove liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const oldRelativeShare =
    lpShareBalance && lpShareTotalSupply
      ? lpShareBalance.div(lpShareTotalSupply).times(100)
      : new BigNumber(0);

  const relativeShareDelta =
    lpShareAmount && lpShareTotalSupply && allowance?.gt(0)
      ? lpShareAmount.div(lpShareTotalSupply).times(-100)
      : new BigNumber(0);

  const newRelativeShare = oldRelativeShare.plus(relativeShareDelta);
  const newLPShareBalance = lpShareBalance?.minus(lpShareAmount ?? new BigNumber(0));
  const newTargetBalance = targetBalance?.plus(targetAmount ?? new BigNumber(0));
  const newUnderlyingBalance = underlyingBalance?.plus(underlyingAmount ?? new BigNumber(0));

  const issuanceFeeRate = series.issuanceFee.times(100).toFixed(2);
  const seriesMatureButUnsettled = series.maturity.isBefore(dayjs()) && !series.scaleAtMaturity;

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? ["Approve", handleApprove, isPending]
    : [
        "Remove Liquidity",
        handleRemovingLiquidity,
        seriesMatureButUnsettled ||
          (!scale && !liquidityToTarget) ||
          lpShareAmount.isZero() ||
          lpShareBalance?.isZero() ||
          (lpShareBalance && lpShareAmount.isGreaterThan(lpShareBalance)) ||
          isPending,
      ];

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
        Remove liquidity from the sP-{series.targetName} -{" "}
        <NextLink href={`/${getNetwork()}/rates/${series.targetName}`} passHref>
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
        If you hold your LP position until series maturity you will be principally protected in{" "}
        {series.underlyingName} terms.
      </Heading>
      <Link
        href="https://medium.com/sensefinance/introducing-sense-space-85a949087209"
        target="_blank"
        rel="noreferrer"
        sx={{ pl: 1, variant: "links.nostyle", color: "primary", display: "inline-block" }}
      >
        Learn More.
      </Link>

      <Grid columns={2} gap={7} sx={{ py: 4, borderBottom: "0.1rem solid", borderBottomColor: "border" }}>
        <Flex sx={{ flexDirection: "column" }}>
          <InfoBox sx={{ fontSize: "1.2rem" }}>
            In a single transaction, your Space LP shares will be converted into {series.underlyingName} or{" "}
            {series.targetName}.
            <br />
            <br />
            Consider holding your Space LP shares until series maturity to protect your principal investment
            in terms.
            <br />
            <br />
            <span sx={{ display: "inline-flex", alignItems: "center" }}>
              How does it work under the hood?{" "}
              <Tooltip
                side="right"
                content={exitCopy(series)}
                sx={{
                  width: 7,
                  lineHeight: "default",
                  borderRadius: "medium",
                }}
              >
                <Icon name="info" sx={{ ml: 2, fill: "primary" }} />
              </Tooltip>
            </span>
            <br />
            <br />
            <Link
              href="https://docs.sense.finance/smart-contracts/space/"
              target="_blank"
              rel="noreferrer"
              sx={{ variant: "links.nostyle", color: "primary", display: "inline-block" }}
            >
              Learn More.
            </Link>
          </InfoBox>

          <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
            <div>
              <Switch id="get-liquidity-in-target" onChange={handleCheckboxChange} />
            </div>
            <Label htmlFor="get-liquidity-in-target" sx={{ fontSize: 1 }}>
              Get removed liquidity in {series.targetName}?
            </Label>
          </Flex>
        </Flex>

        <Flex sx={{ flexDirection: "column" }}>
          <div>
            <Input
              sx={{ pr: "9rem", pb: 5 }}
              variant="large"
              placeholder="0.0"
              labelRight="LP Shares"
              disabled={isPending && showApprovalButton}
              after={
                isWalletConnected ? (
                  <div>
                    Balance: {lpShareBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                    <Button variant="link" disabled={!lpShareBalance} onClick={handleMaxClick}>
                      MAX
                    </Button>
                  </div>
                ) : (
                  "Connect your wallet."
                )
              }
              value={lpShareAmountStr}
              onChange={handleLPShareAmountShare}
            />
          </div>

          {isWalletConnected ? (
            <Flex sx={{ pt: 4, gap: 2, flexWrap: "wrap" }}>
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
                  {
                    title: `${liquidityToTarget ? series.targetName : series.underlyingName} Balance`,
                    oldValue: liquidityToTarget ? targetBalance : underlyingBalance,
                    newValue: liquidityToTarget ? newTargetBalance : newUnderlyingBalance,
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
                  Approximate swap fee of Space.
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
              Swap Fee
            </WithTooltip>
          }
          value="5%"
        />
        <PoolStat title="Issuance Fee" value={`${issuanceFeeRate}%`} />
      </Grid>

      <Flex sx={{ mt: 7, justifyContent: "flex-end" }}>
        <Button variant="primaryOutline" onClick={onDismiss} sx={{ py: 1, px: 4 }}>
          Close
        </Button>

        <Tooltip
          open={seriesMatureButUnsettled ? undefined : false}
          side="right"
          sx={{ width: 7, lineHeight: "default" }}
          content={`Once the series is settled, you'll be able to remove your liquidity. Please check again in a few hours.`}
        >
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
        </Tooltip>
      </Flex>
    </TabPanel>
  );
}

/** @jsxImportSource theme-ui */
import { useState, useReducer } from "react";
import { Link, Flex, Heading, Grid, Label, Switch } from "theme-ui";
import { TabPanel } from "@reach/tabs";
import useSWR, { mutate } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";

import InfoBox from "@/components/InfoBox";
import Input from "@/components/Input";
import Button from "@/components/Button";
import { UserStat, PoolStat } from "@/components/pool/Shared";
import WithTooltip from "@/components/WithTooltip";
import NotificationMsg from "@/components/NotificationMsg";
import { useAllowance, useBalance, useBigNumberInput, useTotalSupply } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { Pool } from "@/types/models";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { bigNumberKFormat } from "@/lib/utils";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("ExitPanel.tsx");

function exitCopy(pool: Pool): JSX.Element {
  return (
    <>
      <strong>This Zap will:</strong>
      <br />
      <ol sx={{ pl: 3, my: 0, "& li": { my: 2 } }}>
        <li>Remove Zeros & Target from this Space.</li>
        <li value="2">(a) Sell Zeros for Target (if before maturity).</li>
        <li value="2">(b) Redeem Zeros for Target (if after maturity).</li>
        <li>
          (Optional) Convert {pool.target.name} to {pool.underlying.name}
        </li>
      </ol>
      <br />
      More details on the interaction in{" "}
      <Link
        href="https://docs.sense.finance/docs/space/"
        target="_blank"
        rel="noreferrer"
        sx={{ variant: "links.nostyle", color: "primary" }}
      >
        the docs.
      </Link>
    </>
  );
}

interface PanelProps {
  pool: Pool;
  onDismiss: () => void;
}

export default function ExitPanel({ pool, onDismiss }: PanelProps): JSX.Element {
  const [liquidityToTarget, setLiquidityToTarget] = useState(false);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const [lpShareAmount, lpShareAmountStr, handleLPShareAmountShare, setLPShareAmount] = useBigNumberInput(
    new BigNumber(0)
  );

  const { allowance } = useAllowance(pool.address, userAccount);

  const { balance: targetBalance, decimals: targetDecimals } = useBalance(pool.target.address, userAccount);

  const { balance: underlyingBalance, decimals: underlyingDecimals } = useBalance(
    pool.underlying.address,
    userAccount
  );

  const { balance: lpShareBalance, decimals: lpShareDecimals } = useBalance(pool.address, userAccount);
  const { totalSupply: lpShareTotalSupply } = useTotalSupply(pool.address);

  const { data: issuanceFee } = useSWR(`${pool.target.name}/issuanceFee`, async () => {
    const [adapter, target] = await Promise.all([
      getContractByAddressAndAbi(pool.series.adapter, "BaseAdapter"),
      getContractByAddressAndAbi(pool.target.address, "Token"),
    ]);
    const [issuanceFee, targetDecimals] = await Promise.all([adapter.getIssuanceFee(), target.decimals()]);

    return ethersToBn(issuanceFee, targetDecimals);
  });

  const { data: liquidityCallData } = useSWR(
    lpShareAmount.isZero() || lpShareBalance?.isZero() || allowance?.isZero()
      ? null
      : `${pool.address}/remove-liquidity/${lpShareAmountStr}/${liquidityToTarget}`,
    async () => {
      const peripheryContract = await getContract("Periphery");
      const removeLiquidity = liquidityToTarget
        ? peripheryContract.callStatic.removeLiquidityToTarget
        : peripheryContract.callStatic.removeLiquidityToUnderlying;

      log.debug(
        "Calling `Periphery.removeLiquidity*` with:",
        JSON.stringify({
          adapter: pool.series.adapter,
          maturity: pool.series.maturity.unix(),
          amount: bnToEthers(lpShareAmount, lpShareDecimals).toString(),
          minAmountsOut: [0, 0],
          minAccepted: 0,
        })
      );

      const targetOrUnderlyingFromSpace = await removeLiquidity(
        pool.series.adapter,
        pool.series.maturity.unix(),
        bnToEthers(lpShareAmount, lpShareDecimals).toString(),
        // Since we are using this to know the amount we're getting, this are dummy values.
        // More info here:
        // https://github.com/balancer-labs/docs-developers/blob/main/resources/joins-and-exits/pool-exits.md#minamountsout
        [0, 0],
        0
      );

      const targetAmount = ethersToBn(
        liquidityToTarget ? targetOrUnderlyingFromSpace : 0,
        targetDecimals?.toNumber()
      );
      const underlyingAmount = ethersToBn(
        liquidityToTarget ? 0 : targetOrUnderlyingFromSpace,
        underlyingDecimals?.toNumber()
      );

      log.debug(
        "`Periphery.removeLiquidity*` returned:",
        JSON.stringify({
          underlyingAmount: underlyingAmount.toString(),
          targetAmount: targetAmount.toString(),
        })
      );

      return {
        targetAmount,
        underlyingAmount,
      };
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
      `Authorize Sense to spend LP Shares of pool z${pool.target.name} - ${pool.target.name}.`,
      `Unable to authorize Sense to spend LP Shares of z${pool.target.name} - ${pool.target.name}.`,
      {
        // TODO: Check this revalidation!
        mined: () => mutate(`${pool.address}/allowance/${userAccount?.address}`),
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const handleRemovingLiquidity = async () => {
    toggleIsPending();

    log.debug(
      "Calling `Periphery.removeLiquidity*` with:",
      JSON.stringify({
        adapter: pool.series.adapter,
        maturity: pool.series.maturity.unix(),
        amount: bnToEthers(lpShareAmount, lpShareDecimals).toString(),
      })
    );

    const peripheryContract = await getContract("Periphery", true);
    const removeLiquidity = liquidityToTarget
      ? peripheryContract.removeLiquidityToTarget
      : peripheryContract.removeLiquidityToUnderlying;

    track(
      () =>
        removeLiquidity(
          pool.series.adapter,
          pool.series.maturity.unix(),
          bnToEthers(lpShareAmount, lpShareDecimals).toString(),
          [0, 0],
          0
        ),
      <NotificationMsg
        message={`Remove liquidity from the pool z${pool.target.name} - ${pool.target.name}.`}
      />,
      `Sense was unable to remove liquidity from the pool z${pool.target.name} - ${pool.target.name}.`,
      {
        // TODO: Check this revalidation!
        mined: () => mutate(`${pool.address}/series/positions`),
        error: (error) => log.error(`Error on remove liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const currentRelativeShare =
    lpShareBalance && lpShareTotalSupply
      ? lpShareBalance.div(lpShareTotalSupply).times(100)
      : new BigNumber(0);

  const relativeShareDelta =
    lpShareAmount && lpShareTotalSupply && allowance?.gt(0)
      ? lpShareAmount.div(lpShareTotalSupply).times(-100)
      : new BigNumber(0);

  const newRelativeShare = currentRelativeShare.plus(relativeShareDelta);
  const newLPShareBalance = lpShareBalance?.minus(lpShareAmount ?? new BigNumber(0));
  const newTargetBalance = targetBalance?.plus(targetAmount ?? new BigNumber(0));
  const newUnderlyingBalance = underlyingBalance?.plus(underlyingAmount ?? new BigNumber(0));

  const issuanceFeeRate = issuanceFee?.times(100).toFixed(2);

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? ["Approve", handleApprove, false]
    : [
        "Remove Liquidity",
        handleRemovingLiquidity,
        lpShareAmount.isZero() ||
          lpShareBalance?.isZero() ||
          (lpShareBalance && lpShareAmount.isGreaterThan(lpShareBalance)),
      ];

  return (
    <TabPanel sx={{ pt: 4 }}>
      <Heading
        as="h5"
        variant="microHeading"
        sx={{
          color: "mediumGray",
          fontSize: 2,
          fontWeight: "body",
        }}
      >
        Exit the Pool
      </Heading>

      <Grid columns={2} gap={7} sx={{ py: 3, borderBottom: "0.1rem solid", borderBottomColor: "border" }}>
        <Flex sx={{ flexDirection: "column" }}>
          <InfoBox sx={{ alignItems: "center" }}>{exitCopy(pool)}</InfoBox>

          <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
            <div>
              <Switch id="sell-claims" onChange={handleCheckboxChange} />
            </div>
            <Label htmlFor="sell-claims" sx={{ fontSize: 2 }}>
              Get removed liquidity in {pool.target.name}?
            </Label>
          </Flex>
        </Flex>

        <div>
          <Input
            sx={{ pr: "9rem", pb: 5 }}
            variant="large"
            placeholder="0.0"
            labelRight="LP Shares"
            disabled={isPending && showApprovalButton}
            after={
              lpShareBalance ? (
                <div>
                  Balance: {lpShareBalance.toFixed(3)}{" "}
                  <Button variant="link" onClick={handleMaxClick}>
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

          <Grid columns={2} sx={{ pt: 3, columnGap: 7, rowGap: 3 }}>
            <UserStat title="Current LP Share Balance" value={lpShareBalance?.toFixed(6) ?? <Skeleton />} />
            <UserStat title="New LP Share Balance" value={newLPShareBalance?.toFixed(6) ?? <Skeleton />} />
            <UserStat title="Current Relative Share" value={`${currentRelativeShare.toFixed(6)}%`} />
            <UserStat title="New Relative Share" value={`${newRelativeShare.toFixed(6)}%`} />

            <UserStat
              title={`Current ${liquidityToTarget ? pool.target.name : pool.underlying.name} Balance`}
              value={
                liquidityToTarget
                  ? targetBalance?.toFixed(6) ?? <Skeleton />
                  : underlyingBalance?.toFixed(6) ?? <Skeleton />
              }
            />
            <UserStat
              title={`New ${liquidityToTarget ? pool.target.name : pool.underlying.name} Balance`}
              value={
                liquidityToTarget
                  ? newTargetBalance?.toFixed(6) ?? <Skeleton />
                  : newUnderlyingBalance?.toFixed(6) ?? <Skeleton />
              }
            />
          </Grid>
        </div>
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
        <PoolStat title="TVL" value={`$${pool.tvl ? bigNumberKFormat(pool.tvl) : <Skeleton />}`} />
        <PoolStat
          title={
            <WithTooltip content="Maturity is the date (00:00 UTC) that Spaces' Zeros mature, after which Space LPs can exit their liquidity position with principal protection.">
              Maturity
            </WithTooltip>
          }
          value={pool.series.maturity.format("MMM Do, YYYY")}
        />
        <PoolStat
          title={
            <WithTooltip
              content={
                <>
                  Approximate swap fee of Space.
                  <br />
                  <br />
                  This fee is deduced from the amount of future yield implied by a Zero, <strong>
                    NOT
                  </strong>{" "}
                  the volume of a trade.
                  <br />
                  <br />
                  For example, let&apos;s assume a fee of ~5%. Before a trade, the Zero price implies a 10%
                  fixed APY, then when a trade occurs, the effective price of the Zero will imply 9.47% APY,
                  or approximately 95% of 10% (0.95 * 10 = 9.5).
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

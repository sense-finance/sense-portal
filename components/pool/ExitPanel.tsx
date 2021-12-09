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
import { UserStat, PoolStat, SpaceName } from "@/components/pool/Shared";
import NotificationMsg from "@/components/NotificationMsg";
import { useAllowance, useBalance, useBigNumberInput } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { Pool } from "@/types/models";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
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
  const [poolShareAmount, poolShareAmountStr, handlePoolShareAmountShare, setPoolShareAmount] =
    useBigNumberInput(new BigNumber(0));

  const { allowance } = useAllowance(pool.address, userAccount);

  const { balance: targetBalance, decimals: targetDecimals } = useBalance(pool.target.address, userAccount);

  const { balance: underlyingBalance, decimals: underlyingDecimals } = useBalance(
    pool.underlying.address,
    userAccount
  );

  const {
    balance: poolShareBalance,
    decimals: poolShareDecimals,
    totalSupply: poolShareTotalSupply,
  } = useBalance(pool.address, userAccount);

  const { data: issuanceFee } = useSWR(`${pool.target.name}/issuanceFee`, async () => {
    const [adapter, target] = await Promise.all([
      getContractByAddressAndAbi(pool.series.adapter, "BaseAdapter"),
      getContractByAddressAndAbi(pool.target.address, "Token"),
    ]);
    const [issuanceFee, targetDecimals] = await Promise.all([adapter.getIssuanceFee(), target.decimals()]);

    return ethersToBn(issuanceFee, targetDecimals);
  });

  const { data: liquidityCallData } = useSWR(
    poolShareAmount.isZero() || poolShareBalance?.isZero() || allowance?.isZero()
      ? null
      : `${pool.address}/remove-liquidity/${poolShareAmountStr}/${liquidityToTarget}`,
    async () => {
      const peripheryContract = await getContract("Periphery", true);
      const removeLiquidity = liquidityToTarget
        ? peripheryContract.callStatic.removeLiquidityToTarget
        : peripheryContract.callStatic.removeLiquidityToUnderlying;

      log.debug(
        "Calling `Periphery.removeLiquidity*` with:",
        JSON.stringify({
          adapter: pool.series.adapter,
          maturity: pool.series.maturity.unix(),
          amount: bnToEthers(poolShareAmount, poolShareDecimals).toString(),
          minAmountsOut: [0, 0],
          minAccepted: 0,
        })
      );

      const targetOrUnderlyingFromSpace = await removeLiquidity(
        pool.series.adapter,
        pool.series.maturity.unix(),
        bnToEthers(poolShareAmount, poolShareDecimals).toString(),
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

  const handleMaxClick = () => setPoolShareAmount(poolShareBalance);
  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setLiquidityToTarget(e.target.checked);

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsPending();

    const poolContract = await getContractByAddressAndAbi(pool.address, "Token", true);
    const peripheryContract = await getContract("Periphery", true);

    track(
      () => poolContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      <NotificationMsg
        message={`Authorize Sense to spend LP Shares of pool z${pool.target.name} - ${pool.target.name}.`}
      />,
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
        amount: bnToEthers(poolShareAmount, poolShareDecimals).toString(),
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
          bnToEthers(poolShareAmount, poolShareDecimals).toString()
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
    poolShareBalance && poolShareTotalSupply
      ? poolShareBalance.div(poolShareTotalSupply).times(100)
      : new BigNumber(0);

  const relativeShareDelta =
    poolShareAmount && poolShareTotalSupply && allowance?.gt(0)
      ? poolShareAmount.div(poolShareTotalSupply).times(-100)
      : new BigNumber(0);

  const newRelativeShare = currentRelativeShare.plus(relativeShareDelta);
  const newPoolShareBalance = poolShareBalance?.minus(poolShareAmount ?? new BigNumber(0));
  const newTargetBalance = targetBalance?.plus(targetAmount ?? new BigNumber(0));
  const newUnderlyingBalance = underlyingBalance?.plus(underlyingAmount ?? new BigNumber(0));

  const issuanceFeeRate = issuanceFee?.times(100).toFixed(6);

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? ["Approve", handleApprove, false]
    : [
        "Remove Liquidity",
        handleRemovingLiquidity,
        poolShareAmount.isZero() ||
          poolShareBalance?.isZero() ||
          (poolShareBalance && poolShareAmount.isGreaterThan(poolShareBalance)),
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
        Enter the Pool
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
              poolShareBalance ? (
                <div>
                  Balance: {poolShareBalance.toFixed(3)}{" "}
                  <Button variant="link" onClick={handleMaxClick}>
                    MAX
                  </Button>
                </div>
              ) : (
                "Connect your wallet."
              )
            }
            value={poolShareAmountStr}
            onChange={handlePoolShareAmountShare}
          />

          <Grid columns={2} sx={{ pt: 3, columnGap: 7, rowGap: 3 }}>
            <UserStat title="Current LP Share Balance" value={poolShareBalance?.toFixed(6) ?? <Skeleton />} />
            <UserStat title="New LP Share Balance" value={newPoolShareBalance?.toFixed(6) ?? <Skeleton />} />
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
        <PoolStat title="TVL" value={`$${pool.tvl?.div(1000).toFormat(1) ?? <Skeleton />}K`} />
        <PoolStat title="Maturity" value={pool.series.maturity.format("MMM Do, YYYY")} />
        <PoolStat title="Swap Fee" value="-" />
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

/** @jsxImportSource theme-ui */
import { useState, useReducer } from "react";
import { Link, Flex, Heading, Grid, Label, Switch } from "theme-ui";
import NextLink from "next/link";
import { TabPanel } from "@reach/tabs";
import { ListboxInput, ListboxButton, ListboxPopover, ListboxList, ListboxOption } from "@reach/listbox";
import useSWR, { mutate } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";

import InfoBox from "@/components/InfoBox";
import Input from "@/components/Input";
import Tooltip from "@/components/Tooltip";
import Icon from "@/components/Icon";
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
import TokenIcon from "@/components/TokenIcon";
import { getNetwork } from "@/lib/network";
import { getTargetUnderlying, getTickerMetadata, bigNumberKFormat } from "@/lib/utils";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("EnterPanel.tsx");

function enterCopy(pool: Pool): JSX.Element {
  return (
    <>
      <strong>This Zap will:</strong>
      <br />
      <ol sx={{ pl: 3, my: 0, "& li": { my: 2 } }}>
        <li>
          Split up your {pool.target.name} or {pool.underlying.name} into two parts.
        </li>
        <li>
          Deposit one part of {pool.target.name} or {pool.underlying.name} into Sense and issue Zeros &
          Claims.
        </li>
        <li>
          Deposit another part of {pool.target.name} or {pool.underlying.name} and freshly minted Zeros into
          Space.
        </li>
        <li>(Optional) Sell Claims.</li>
      </ol>
    </>
  );
}

interface PanelProps {
  pool: Pool;
  onDismiss: () => void;
}

export default function EnterPanel({ pool, onDismiss }: PanelProps): JSX.Element {
  // The possible options for tokens are always a tuple of [target, underlying].
  // Rationale: we want to easily switch between them.
  const tokens = [pool.target, pool.underlying];
  const [sellClaims, setSellClaims] = useState(false);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(0);
  const selectedToken = tokens[selectedTokenIdx];

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const [
    selectedTokenAmount,
    selectedTokenAmountStr,
    handleSelectedTokenAmountChange,
    setSelectedTokenAmount,
  ] = useBigNumberInput(new BigNumber(0));

  const { balance: selectedTokenBalance, decimals: selectedTokenDecimals } = useBalance(
    selectedToken.address,
    userAccount
  );
  const { balance: claimBalance, decimals: claimDecimals } = useBalance(pool.series.claim, userAccount);
  const { allowance } = useAllowance(selectedToken.address, userAccount);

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
    selectedTokenAmount.isZero() || allowance?.isZero()
      ? null
      : `${pool.address}/add-liquidity/${selectedTokenAmountStr}/${sellClaims}`,
    async () => {
      const [peripheryContract, adapterContract] = await Promise.all([
        getContract("Periphery"),
        getContractByAddressAndAbi(pool.series.adapter, "BaseAdapter"),
      ]);

      const addLiquidity =
        selectedTokenIdx === 0
          ? peripheryContract.callStatic.addLiquidityFromTarget
          : peripheryContract.callStatic.addLiquidityFromUnderlying;

      log.debug(
        "Calling `Periphery.addLiquidity*` with:",
        JSON.stringify({
          adapter: pool.series.adapter,
          maturity: pool.series.maturity.unix(),
          amount: bnToEthers(selectedTokenAmount, selectedTokenDecimals).toString(),
          mode: sellClaims ? "sell claims" : "hodl claims",
        })
      );

      const [targetAmount, issuedClaimsAmount, lpShareAmount] = await addLiquidity(
        pool.series.adapter,
        pool.series.maturity.unix(),
        bnToEthers(selectedTokenAmount, selectedTokenDecimals),
        sellClaims ? 0 : 1
      );

      const bnTargetAmount = selectedTokenBalance?.minus(
        ethersToBn(targetAmount, selectedTokenDecimals?.toNumber())
      );
      const bnIssuedClaimsAmount = ethersToBn(issuedClaimsAmount, claimDecimals?.toNumber());
      const bnLPSharesAmount = ethersToBn(lpShareAmount, lpShareDecimals?.toNumber());

      const scale = await adapterContract.callStatic.scale();
      const underlyingAmount = selectedTokenBalance?.minus(ethersToBn(targetAmount).times(ethersToBn(scale)));

      log.debug(
        "`Periphery.addLiquidity*` returned:",
        JSON.stringify({
          underlyingAmount: underlyingAmount?.toString(),
          targetAmount: bnTargetAmount?.toString(),
          issuedClaimsAmount: bnIssuedClaimsAmount.toString(),
          lpShareAmount: bnLPSharesAmount.toString(),
          balance: selectedTokenBalance?.toString(),
        })
      );

      return {
        underlyingAmount,
        targetAmount: bnTargetAmount,
        issuedClaimsAmount: bnIssuedClaimsAmount,
        lpShareAmount: bnLPSharesAmount,
      };
    }
  );
  const { targetAmount, underlyingAmount, issuedClaimsAmount, lpShareAmount } = liquidityCallData || {};

  const handleMaxClick = () => setSelectedTokenAmount(selectedTokenBalance);
  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => setSellClaims(e.target.checked);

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
        // TODO: Check this revalidation!
        mined: () => mutate(`${selectedToken.name}/allowance/${userAccount?.address}`),
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const handleAddingLiquidity = async () => {
    toggleIsPending();

    log.debug(
      "Calling `Periphery.addLiquidity*` with:",
      JSON.stringify({
        adapter: pool.series.adapter,
        maturity: pool.series.maturity.unix(),
        amount: bnToEthers(selectedTokenAmount, selectedTokenDecimals).toString(),
        mode: sellClaims ? "sell claims" : "hodl claims",
      })
    );

    const peripheryContract = await getContract("Periphery", true);
    const addLiquidity =
      selectedTokenIdx === 0
        ? peripheryContract.addLiquidityFromTarget
        : peripheryContract.addLiquidityFromUnderlying;

    track(
      () =>
        addLiquidity(
          pool.series.adapter,
          pool.series.maturity.unix(),
          bnToEthers(selectedTokenAmount, selectedTokenDecimals),
          sellClaims ? 0 : 1
        ),
      <NotificationMsg
        message={`Add liquidity to the pool z${pool.target.name} - ${pool.target.name} with ${selectedTokenAmount} of ${selectedToken.name}.`}
      />,
      `Sense was unable to add liquidity to the pool z${pool.target.name} - ${pool.target.name} with ${selectedTokenAmount} of ${selectedToken.name}.`,
      {
        // TODO: Check this revalidation!
        mined: () => mutate(`${selectedToken.name}/series/positions`),
        error: (error) => log.error(`Error on add liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const oldRelativeShare =
    lpShareBalance && lpShareTotalSupply
      ? lpShareBalance.div(lpShareTotalSupply).times(100)
      : new BigNumber(0);

  const relativeShareDelta =
    lpShareAmount && lpShareTotalSupply ? lpShareAmount.div(lpShareTotalSupply).times(100) : new BigNumber(0);

  const newRelativeShare = oldRelativeShare.plus(relativeShareDelta);
  const newLPShareBalance = lpShareBalance?.plus(lpShareAmount ?? new BigNumber(0));
  const newClaimBalance = claimBalance?.plus(issuedClaimsAmount ?? new BigNumber(0));
  const newSelectedTokenAmount =
    (selectedTokenIdx === 0 ? targetAmount : underlyingAmount) ?? new BigNumber(0);

  const issuanceFeeRate = issuanceFee?.times(100).toFixed(2);

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? ["Approve", handleApprove, false]
    : [
        "Add Liquidity",
        handleAddingLiquidity,
        selectedTokenAmount.isZero() ||
          !selectedTokenBalance ||
          selectedTokenBalance.isLessThan(selectedTokenAmount),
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
        Earn yield by providing liquidity in the z{pool.target.name} -{" "}
        <NextLink href={`/${getNetwork()}/rates/${pool.target.name}`} passHref>
          <Link
            sx={{ variant: "links.nostyle", color: "primary", display: "inline-block", cursor: "pointer" }}
          >
            {pool.target.name}
          </Link>
        </NextLink>{" "}
        Space AMM Pool.
      </Heading>
      <Heading
        as="h5"
        variant="microHeading"
        sx={{
          py: 2,
          color: "mediumGray",
          fontSize: 1,
          fontWeight: "body",
          display: "inline-block",
        }}
      >
        Hold your LP position until series maturity to be principally protected in {pool.underlying.name}{" "}
        terms.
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
            In a single transaction, your {pool.underlying.name} or {pool.target.name} will be converted into
            Space LP shares, and any extra {pool.target.name}/Claims will be returned.
            <br />
            <br />
            If you’re a relatively large LP, consider not selling Claims in the same transaction, and rather
            sell Claims in chunks through numerous transactions.
            <br />
            <br />
            <span sx={{ display: "inline-flex", alignItems: "center" }}>
              How does it work under the hood?{" "}
              <Tooltip
                side="right"
                content={enterCopy(pool)}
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
              <Switch id="sell-claims" onChange={handleCheckboxChange} />
            </div>
            <Label htmlFor="sell-claims" sx={{ fontSize: 1 }}>
              Sell Claims in the same transaction?
            </Label>
          </Flex>
        </Flex>

        <div>
          <Input
            sx={{ pr: "9rem", pb: 5 }}
            variant="large"
            placeholder="0.0"
            disabled={isPending && showApprovalButton}
            labelRight={
              <ListboxInput
                value={selectedToken.name}
                defaultValue={selectedToken.name}
                onChange={(newValue) => setSelectedTokenIdx(+newValue)}
              >
                <Flex sx={{ alignItems: "center" }}>
                  <TokenIcon
                    token={getTargetUnderlying(pool.target.name) ?? pool.target.name}
                    protocol={selectedTokenIdx === 0 ? getTickerMetadata(pool.target.name)?.icon : undefined}
                    scale={3}
                    sx={{ mr: 2, mt: -1 }}
                  />
                  {selectedToken.name}
                  <ListboxButton
                    arrow={
                      <Flex>
                        <Icon name="chevronDown" size={"1.2rem"} sx={{ color: "text" }} />
                      </Flex>
                    }
                    sx={{
                      border: "none",
                      cursor: "pointer",
                    }}
                  />
                </Flex>
                <ListboxPopover sx={{ zIndex: 2 }}>
                  <ListboxList>
                    {tokens.map((token, idx) => (
                      <ListboxOption key={token.name} value={idx.toString()}>
                        {token.name}
                      </ListboxOption>
                    ))}
                  </ListboxList>
                </ListboxPopover>
              </ListboxInput>
            }
            after={
              selectedTokenBalance ? (
                <div>
                  Balance: {selectedTokenBalance.toFixed(3)}{" "}
                  <Button variant="link" onClick={handleMaxClick}>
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

          <Flex sx={{ pt: 4, gap: 2, flexWrap: "wrap" }}>
            <UserStat
              title="LP Share Balance"
              oldValue={lpShareBalance?.toFixed(6) ?? <Skeleton />}
              newValue={newLPShareBalance?.toFixed(6) ?? <Skeleton />}
            />
            <UserStat
              title="Relative Share"
              oldValue={`${oldRelativeShare.toFixed(6)}%`}
              newValue={`${newRelativeShare.toFixed(6)}%`}
            />

            {sellClaims ? (
              <>
                <UserStat
                  title="Token Balance"
                  oldValue={selectedTokenBalance?.toFixed(6) ?? <Skeleton />}
                  newValue={newSelectedTokenAmount?.toFixed(6) ?? <Skeleton />}
                />
              </>
            ) : (
              <>
                <UserStat
                  title="Claim Balance"
                  oldValue={claimBalance?.toFixed(6) ?? <Skeleton />}
                  newValue={newClaimBalance?.toFixed(6) ?? <Skeleton />}
                />
              </>
            )}
          </Flex>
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

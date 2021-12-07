/** @jsxImportSource theme-ui */
import { useState, useReducer } from "react";
import { Close, Flex, Heading, Grid, Box, Text, Label, Switch } from "theme-ui";
import { Tabs, TabList, Tab as ReachTab, TabPanels, TabPanel } from "@reach/tabs";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { ListboxInput, ListboxButton, ListboxPopover, ListboxList, ListboxOption } from "@reach/listbox";
import { useBreakpointIndex } from "@theme-ui/match-media";
import useSWR, { mutate } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";

import { fadeIn, slideUp } from "@/lib/animation/keyframes";
import ExternalLink from "@/components/ExternalLink";
import InfoBox from "@/components/InfoBox";
import Input from "@/components/Input";
import Icon from "@/components/Icon";
import Button from "@/components/Button";
import NotificationMsg from "@/components/NotificationMsg";
import { useAllowance, useBalance, useBigNumberInput } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { Pool } from "@/types/models";
import { getAdapter, getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { chainApi } from "@/lib/api";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers } from "@/lib/bignumber";
import TokenIcon from "@/components/TokenIcon";
import { getEtherscanLink, getTargetUnderlying, getTickerMetadata } from "@/lib/utils";
import globalLog from "@/lib/logger";
import { getNetwork } from "../../lib/network";

const log = globalLog.getLogger("PoolDialog.tsx");

interface PoolDialogProps {
  pool: Pool;
  isOpen: boolean;
  onDismiss: () => void;
  tokenIcon: React.ReactNode;
}

function PoolStat({ title, value }): JSX.Element {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Text sx={{ color: "gray" }}>{title}</Text>
      <Text>{value}</Text>
    </Box>
  );
}

function UserStat({ title, value }): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column" }}>
      <Text sx={{ fontSize: 1, color: "gray" }}>{title}</Text>
      <Text sx={{ fontSize: 4 }}>{value}</Text>
    </Flex>
  );
}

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

function EnterPanel({ pool, onDismiss }: PanelProps): JSX.Element {
  // The possible options for tokens are always a tuple of [target, underlying].
  // Rationale: we want to easily switch between them.
  const tokens = [pool.target, pool.underlying];
  const [sellClaims, setSellClaims] = useState(false);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(0);
  const selectedToken = tokens[selectedTokenIdx];

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const [selectedTokenAmount, selectedTokenAmountStr, onSelectedTokenAmountChange, setSelectedTokenAmount] =
    useBigNumberInput(new BigNumber(0));

  const { balance: selectedTokenBalance, decimals: selectedTokenDecimals } = useBalance(
    selectedToken.address,
    userAccount
  );
  const { balance: claimBalance, decimals: claimDecimals } = useBalance(pool.series.claim, userAccount);
  const { allowance } = useAllowance(selectedToken.address, userAccount);

  const { data: poolShareBalanceData } = useSWR(`${pool.id}/balance/${userAccount?.address}`, async () => {
    const vaultContract = await getContract("Vault");
    const [poolAddress] = await vaultContract.getPool(pool.id);
    return chainApi.getBalance(poolAddress, userAccount?.address);
  });
  const [poolShareBalance, poolShareDecimals, poolShareTotalSupply] = poolShareBalanceData || [];

  const handleMaxClick = () => setSelectedTokenAmount(selectedTokenBalance);
  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => setSellClaims(e.target.checked);

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsPending();

    const selectedTokenContract = await getContractByAddressAndAbi(selectedToken.address, "Token", true);
    const peripheryContract = await getContract("Periphery", true);

    track(
      () => selectedTokenContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      <NotificationMsg message={`Authorize Sense to spend ${selectedToken.name}.`} />,
      `Unable to authorize Sense to spend ${selectedToken.name}.`,
      {
        mined: () => mutate(`${selectedToken.name}/allowance/${userAccount?.address}`),
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const handleAddingLiquidity = async () => {
    toggleIsPending();

    const peripheryContract = await getContract("Periphery", true);
    const adapter = await getAdapter(selectedToken.name);

    log.debug(
      "Calling `Periphery.addLiquidity*` with:",
      JSON.stringify({
        adapter: adapter.address,
        maturity: pool.series.maturity.unix(),
        amount: bnToEthers(selectedTokenAmount, selectedTokenDecimals).toString(),
        mode: sellClaims ? "sell claims" : "hodl claims",
      })
    );

    const contractFunction =
      selectedTokenIdx === 0
        ? peripheryContract.addLiquidityFromTarget
        : peripheryContract.addLiquidityFromUnderlying;

    track(
      () =>
        contractFunction(
          adapter.address,
          pool.series.maturity.unix(),
          bnToEthers(selectedTokenAmount, selectedTokenDecimals),
          sellClaims ? 0 : 1
        ),
      <NotificationMsg
        message={`Add liquidity to the pool ${pool.id} with ${selectedTokenAmount} of ${selectedToken.name}.`}
      />,
      `Sense was unable to add liquidity to the pool ${pool.id} with ${selectedTokenAmount} of ${selectedToken.name}.`,
      {
        // Check this revalidation!
        mined: () => mutate(`${selectedToken.name}/series/positions`),
        error: (error) => log.error(`Error on add liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const currentRelativeShare =
    poolShareBalance && poolShareTotalSupply
      ? poolShareBalance.div(poolShareTotalSupply).times(100)
      : new BigNumber(0);

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const [buttonText, buttonHandler] = showApprovalButton
    ? ["Approve", handleApprove]
    : ["Add Liquidity", handleAddingLiquidity];

  const buttonDisabled = false;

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
          <InfoBox sx={{ alignItems: "center" }}>{enterCopy(pool)}</InfoBox>

          <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
            <div>
              <Switch id="sell-claims" onChange={handleCheckboxChange} />
            </div>
            <Label htmlFor="sell-claims" sx={{ fontSize: 2 }}>
              Sell Claims in the same transaction?
            </Label>
          </Flex>
        </Flex>

        <div>
          <Input
            sx={{ pr: "9rem", pb: 5 }}
            variant="large"
            placeholder="0.0"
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
                    sx={{ mr: 2 }}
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
            onChange={onSelectedTokenAmountChange}
          />

          <Grid columns={2} sx={{ pt: 3, columnGap: 7, rowGap: 3 }}>
            <UserStat title="Current LP Share Balance" value={poolShareBalance?.toFixed(3) ?? <Skeleton />} />
            <UserStat title="New LP Share Balance" value="10.000" />
            <UserStat title="Current Relative Share" value={`${currentRelativeShare.toString()}%`} />
            <UserStat title="New Relative Share" value="1.02%" />

            {sellClaims ? (
              <>
                <UserStat title="Current Claim Balance" value={claimBalance?.toFixed(3) ?? <Skeleton />} />
                <UserStat title="New Claim Balance" value="1.5" />
              </>
            ) : (
              <>
                <UserStat
                  title="Current Token Balance"
                  value={selectedTokenBalance?.toFixed(3) ?? <Skeleton />}
                />
                <UserStat title="New Token Balance" value="1.5" />
              </>
            )}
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
        <PoolStat title="7D APY" value="12%" />
        <PoolStat title="TVL" value={`$${pool.tvl?.div(1000).toFormat(1) ?? "-"}K`} />
        <PoolStat title="Volume 7D ($)" value="$351.4k" />
        <PoolStat title="Volume 24H ($)" value="$221.4k" />
        <PoolStat title="Maturity" value={pool.series.maturity.format("MMM Do, YYYY")} />
        <PoolStat title="Swap Fee" value="0.04%" />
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

function Tab({ active, children, ...props }): JSX.Element {
  return (
    <ReachTab
      sx={{
        height: "3rem",
        px: 0,
        fontSize: 2,
        ...(active
          ? {
              color: "primary",
              borderBottom: "0.2rem solid",
              borderBottomColor: "primary",
            }
          : {
              color: "mediumGray",
              borderBottom: "0.1rem transparent",
              "&:hover": { color: "primary" },
            }),
      }}
      {...props}
    >
      {children}
    </ReachTab>
  );
}

export function PoolDialog({
  pool,
  isOpen,
  onDismiss,
  tokenIcon,
}: React.PropsWithChildren<PoolDialogProps>): JSX.Element | null {
  const [tabIndex, setTabIndex] = useState(0);
  const bpi = useBreakpointIndex();

  const handleTabsChange = (index: number) => setTabIndex(index);

  return (
    <DialogOverlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <DialogContent
        aria-label="Pool Dialog"
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "93.2rem" }),
          p: 5,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <div>
          <Flex sx={{ alignItems: "center" }}>
            {tokenIcon}

            <Heading
              as="h4"
              variant="microHeading"
              sx={{ fontSize: 3, textAlign: "center", fontWeight: "body" }}
            >
              Lorem Ipsum
            </Heading>

            <ExternalLink
              href={getEtherscanLink(getNetwork(), pool.address, "address")}
              sx={{ color: "primary", ml: 4 }}
            >
              Pool
            </ExternalLink>
            <ExternalLink
              href={getEtherscanLink(getNetwork(), pool.target.address, "address")}
              sx={{ color: "primary" }}
            >
              Target Token
            </ExternalLink>
            <ExternalLink
              href={getEtherscanLink(getNetwork(), pool.series.zero, "address")}
              sx={{ color: "primary" }}
            >
              Zero Token
            </ExternalLink>

            <Flex sx={{ justifyContent: "flex-end", flex: 1 }}>
              <Close
                aria-label="close"
                sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }}
                onClick={onDismiss}
              />
            </Flex>
          </Flex>

          <Tabs index={tabIndex} onChange={handleTabsChange}>
            <TabList
              sx={{
                pt: 2,
                backgroundColor: "transparent",
                borderBottom: (theme) => `0.1rem solid ${theme?.colors?.border}`,
              }}
            >
              <Flex sx={{ justifyContent: "space-between", flexBasis: "30%" }}>
                <Tab active={tabIndex === 0}>Enter</Tab>
                <Tab active={tabIndex === 1}>Exit</Tab>
                <Tab active={tabIndex === 2}>Migrate</Tab>
              </Flex>
            </TabList>

            <TabPanels>
              <EnterPanel pool={pool} onDismiss={onDismiss} />
            </TabPanels>
          </Tabs>
        </div>
      </DialogContent>
    </DialogOverlay>
  );
}

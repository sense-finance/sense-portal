/** @jsxImportSource theme-ui */
import { ChangeEvent, useEffect, useReducer, useState } from "react";
import { ethers } from "ethers";
import { Flex, Grid, Label } from "theme-ui";
import BigNumber from "bignumber.js";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { isAddress } from "ethers/lib/utils";

import * as Dialog from "@/components/Dialog";
import * as Accordion from "@/components/Accordion";
import * as PreviewTx from "@/components/PreviewTx";
import Input from "@/components/Input";
import Button from "@/components/Button";
import { Addresses } from "@/components/pool/Shared";

import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { ethersToBn } from "@/lib/bignumber";
import { BASE_PRECISION } from "@/lib/constants";
import { dayjs } from "@/lib/dayjs";
import { doNothing, getTargetUnderlying, getTickerMetadata, targetToTicker } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import TokenIcon from "../TokenIcon";
import WithTooltip from "../WithTooltip";
import { useSenseState } from "@/lib/hooks/chain/protocol";
import log from "@/lib/logger";
import useAccountsStore from "@/stores/accounts";
import useTransactionsStore from "@/stores/transactions";
import { AdapterMode } from "@/types/models";
import { Alert } from "../Alert";

const DEFAULT_TARGET_DURATION = 3;
const MIN_TARGET_DURATION = 1;
const MAX_TARGET_DURATION_WEEKS = 52 * 2;
const MAX_TARGET_DURATION_MONTHS = 24;
const INVALID_ADDRESS_ERROR = "Please enter a valid address.";
const INVALID_FACTORY_ERROR = "Please enter a valid factory.";
const FACTORY_NOT_SUPPORTED_ERROR = "Factory is not supported. Please choose another factory.";
const UNSUPPORTED_TARGET_ERROR =
  "This target is not supported or adapter already exists. Please try another target.";
const INVALID_TARGET_DURATION = "Please enter a valid duration, between";
const INVALID_DATA_ERROR = "Please enter a valid even-length hexstring.";

const labelStyle = {
  fontSize: 1,
  fontWeight: "light",
  color: "mutedNeutral",
  fontFamily: "heading",
};
interface FactoryParams {
  oracle: string;
  stake: string;
  stakeSize: BigNumber;
  stakeSymbol: string;
  minm: number;
  maxm: number;
  ifee: BigNumber;
  mode: "Monthly" | "Weekly";
  tilt: BigNumber;
  guard: BigNumber;
}

export default function AddAdapterDialog(): JSX.Element {
  const bpi = useBreakpointIndex();
  const { currentAccount } = useAccountsStore();

  const [factoryAddressInputError, setFactoryAddressInputError] = useState<string | undefined>();
  const [targetAddressInputError, setTargetAddressInputError] = useState<string | undefined>();
  const [rewardRecipientInputError, setRewardRecipientInputError] = useState<string | undefined>();
  const [targetDurationInputError, setTargetDurationInputError] = useState<string | undefined>();
  const [dataInputError, setDataInputError] = useState<string | undefined>();
  const [factoryParams, setFactoryParams] = useState<FactoryParams | undefined>();

  const [factory, setFactory] = useState("");
  const [target, setTarget] = useState("");
  const [data, setData] = useState("");
  const [targetSymbol, setTargetSymbol] = useState<string | undefined>();
  const [rewardRecipient, setRewardRecipient] = useState("");
  const [targetDuration, setTargetDuration] = useState(DEFAULT_TARGET_DURATION.toString());
  const [isOwnableFactory, setIsOwnableFactory] = useState(false);
  const invalidRLVParams =
    rewardRecipient === "" ||
    !!rewardRecipientInputError ||
    !isAddress(rewardRecipient) ||
    targetDuration === "" ||
    !!targetDurationInputError ||
    isNaN(parseInt(targetDuration));

  const [loading, setLoading] = useState(false); // whether we are currently doing some background fetches
  const [isDeployPending, toggleIsDeployPending] = useReducer((prevPending) => !prevPending, false);

  const [accordionState, setAccordionState] = useState<{ addresses: boolean; params: boolean }>({
    addresses: false,
    params: false,
  });
  const toggleParamAccordion = () => {
    return setAccordionState({ ...accordionState, params: !accordionState.params });
  };
  const toggleAddressAccordion = () => {
    return setAccordionState({ ...accordionState, addresses: !accordionState.addresses });
  };
  const [wasAddressesOpen, setWasAddressesOpen] = useState(false);

  const track = useTransactionsStore((state) => state.track);

  const { guarded } = useSenseState();

  const onFactoryChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const address = event.target.value;
    setFactoryParams(undefined);
    setFactory(address);
    setLoading(true);
    setFactoryAddressInputError(undefined);
    setTargetAddressInputError(undefined);
    setIsOwnableFactory(false);
    const isValid = isAddress(address);

    if (isValid) {
      const [factoryContract, peripheryContract] = await Promise.all([
        getContractByAddressAndAbi(address, "BaseFactory"),
        getContract("Periphery"),
      ]);
      const [params, factorySupported] = await Promise.all([
        factoryContract.factoryParams().catch(() => undefined),
        peripheryContract.factories(address),
      ]);

      if (params) {
        const stakeContract = await getContractByAddressAndAbi(params.stake, "Token");
        const [stakeSymbol, stakeDecimals] = await Promise.all([
          stakeContract.symbol(),
          stakeContract.decimals(),
        ]);
        const factoryParams: FactoryParams = {
          ...params,
          minm: params.minm.toNumber() * 1000,
          maxm: params.maxm.toNumber() * 1000,
          mode: params.mode === AdapterMode.Monthly ? "Monthly" : "Weekly",
          stakeSymbol,
          stakeSize: ethersToBn(params.stakeSize, stakeDecimals),
          ifee: ethersToBn(params.ifee, BASE_PRECISION).times(100),
          tilt: ethersToBn(params.tilt, BASE_PRECISION).times(100),
          guard: params.guard && ethersToBn(params.guard, BASE_PRECISION),
        };
        setFactoryParams(factoryParams);

        // Check whether the factory follows the Ownable*Factory interface
        const factory = new ethers.Contract(
          address,
          ["function rlvFactory() returns (address)"],
          factoryContract.provider
        );
        try {
          await factory.callStatic.rlvFactory();
          setIsOwnableFactory(true);
          previewAdapterAndRollerDeploy(target, address, targetDuration, rewardRecipient, data);
        } catch (_e) {
          setIsOwnableFactory(false);
          previewAdapterDeploy(target, address, data);
        }
      } else if (params && !factorySupported) {
        setFactoryAddressInputError(FACTORY_NOT_SUPPORTED_ERROR);
      } else {
        setFactoryAddressInputError(INVALID_FACTORY_ERROR);
      }
    } else if (!isValid && address.length > 0) {
      setFactoryAddressInputError(INVALID_ADDRESS_ERROR);
    }

    setLoading(false);
  };

  useEffect(() => {
    if (factoryParams) {
      setAccordionState({ params: true, addresses: wasAddressesOpen });
    } else {
      setWasAddressesOpen(accordionState.addresses);
      setAccordionState({ params: false, addresses: false });
    }
  }, [factoryParams]);

  const onTargetChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const newTarget = event.target.value;
    setTarget(newTarget);
    setTargetAddressInputError(undefined);

    const isValid = isAddress(newTarget);
    if (!isValid && newTarget.length > 0) {
      setTargetAddressInputError(INVALID_ADDRESS_ERROR);
    } else if (isValid) {
      isOwnableFactory
        ? previewAdapterAndRollerDeploy(factory, newTarget, rewardRecipient, targetDuration, data)
        : previewAdapterDeploy(factory, newTarget, data);
    }
  };

  const onTargetDurationChange = async (event: ChangeEvent<HTMLInputElement>) => {
    setTargetDurationInputError(undefined);
    const newTargetDuration = event.target.value;
    setTargetDuration(newTargetDuration);
    const monthly = factoryParams?.mode === "Monthly";
    const maxDuration = monthly ? MAX_TARGET_DURATION_MONTHS : MAX_TARGET_DURATION_WEEKS;
    const error = ` ${MIN_TARGET_DURATION} - ${maxDuration} ${monthly ? "months" : "weeks"}`;
    const duration = parseInt(newTargetDuration);

    if (isNaN(duration) || duration < MIN_TARGET_DURATION || duration > maxDuration) {
      setTargetDurationInputError(INVALID_TARGET_DURATION + error);
    } else {
      previewAdapterAndRollerDeploy(factory, target, rewardRecipient, newTargetDuration, data);
    }
  };

  const onRewardRecipientChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const newRecipient = event.target.value;
    setRewardRecipientInputError(undefined);
    setRewardRecipient(newRecipient);
    const isValid = isAddress(newRecipient);
    if (!isValid && newRecipient.length > 0) {
      setRewardRecipientInputError(INVALID_ADDRESS_ERROR);
    } else if (isValid) {
      previewAdapterAndRollerDeploy(factory, target, newRecipient, targetDuration, data);
    }
  };

  const onDataChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const newData = event.target.value;
    setDataInputError(undefined);
    setData(newData);
    if (newData.length === 0 || (ethers.utils.isHexString(newData) && newData.length % 2 === 0)) {
      isOwnableFactory
        ? previewAdapterAndRollerDeploy(factory, target, rewardRecipient, targetDuration, newData)
        : previewAdapterDeploy(factory, target, newData);
    } else {
      setDataInputError(INVALID_DATA_ERROR);
    }
  };

  async function previewAdapterDeploy(factory: string, target: string, data: string): Promise<void> {
    if (!isAddress(factory) || !isAddress(target) || !ethers.utils.isHexString(data) || data.length % 2 === 0)
      return;
    setLoading(true);
    const periphery = await getContract("Periphery");
    try {
      await periphery.callStatic.deployAdapter(factory, target, data.length === 0 ? "0x" : data);
    } catch (e) {
      console.error(`Couldn't preview deploying adapter: ${e}`);
      setTargetAddressInputError(UNSUPPORTED_TARGET_ERROR);
    }
    setLoading(false);
  }

  async function previewAdapterAndRollerDeploy(
    factory: string,
    target: string,
    rewardRecipient: string,
    targetDuration: string,
    data: string
  ): Promise<void> {
    if (
      !isAddress(factory) ||
      !isAddress(target) ||
      !isAddress(rewardRecipient) ||
      isNaN(parseInt(targetDuration)) ||
      (data !== "" && !ethers.utils.isHexString(data)) ||
      data.length % 2 === 0
    )
      return;
    setLoading(true);
    const deployer = await getContract("RollerAdapterDeployer");
    try {
      await deployer.callStatic.deploy(
        factory,
        target,
        data.length === 0 ? "0x" : data,
        rewardRecipient,
        parseInt(targetDuration)
      );
    } catch (e) {
      console.error(`Couldn't preview deploying adapter and RLV: ${e}`);
      setTargetAddressInputError(UNSUPPORTED_TARGET_ERROR);
    }
    setLoading(false);
  }

  useEffect(() => {
    setTargetSymbol(undefined);
    if (!target) return;
    const isValid = isAddress(target);
    if (isValid) {
      getContractByAddressAndAbi(target, "Token")
        .then((t) => t.symbol())
        .then(setTargetSymbol)
        .catch(doNothing);
    }
  }, [target]);

  const deploy = async () => {
    if (isOwnableFactory && invalidRLVParams)
      return log.warn(
        `Invalid RLV params target duration (got: ${targetDuration}) or reward recipient (got: ${rewardRecipient})`
      );
    toggleIsDeployPending();
    const _data = data.length === 0 ? "0x" : data;
    const deployFunc = isOwnableFactory
      ? () =>
          getContract("RollerAdapterDeployer", true).then((d) =>
            d.deploy(factory, target, _data, rewardRecipient, parseInt(targetDuration))
          )
      : () => getContract("Periphery", true).then((p) => p.deployAdapter(factory, target, _data));
    track(
      deployFunc,
      `Deploy ${targetSymbol} adapter${isOwnableFactory ? " and RLV" : ""}.`,
      `Sense was unable to deploy ${targetSymbol} adapter${isOwnableFactory ? " and RLV" : ""}.`,
      {
        mined: () => {
          setTarget("");
        },
        error: (error) =>
          log.error(`Error deploying adapter${isOwnableFactory ? " and RLV" : ""}: ${JSON.stringify(error)}`),
        finally: toggleIsDeployPending,
      }
    );
  };

  const buttonDisabled =
    isDeployPending ||
    loading ||
    !currentAccount ||
    !!targetAddressInputError ||
    !!factoryAddressInputError ||
    !!dataInputError ||
    !target ||
    !factory ||
    (isOwnableFactory && invalidRLVParams);
  const isButtonLoading = isDeployPending;
  const buttonText = !currentAccount ? "Connect your wallet" : "Deploy Adapter";
  return (
    <Dialog.Content
      aria-label="open fixed rate"
      sx={{
        variant: bpi === 0 ? "dialog.mobile" : "dialog.desktop",
        p: 2,
        borderRadius: "medium",
      }}
    >
      <Dialog.Header
        sx={{ p: 3 }}
        title="New Adapter"
        description={<p>Choose a factory and a target and deploy a new adapter</p>}
      />

      <Flex sx={{ flexDirection: "column", px: 3, pb: 3, mt: 3 }}>
        <Label htmlFor="factory" variant="text.default" sx={labelStyle}>
          Choose Factory
        </Label>
        <Input
          id="factory"
          variant="large"
          placeholder="0xdead...beef"
          spellCheck={false}
          sx={{ mt: 2 }}
          error={!!factoryAddressInputError}
          message={factoryAddressInputError}
          value={factory}
          onChange={onFactoryChange}
        />

        <Label htmlFor="target" variant="text.default" sx={{ mt: 3, ...labelStyle }}>
          Choose Target
        </Label>
        <Input
          id="target"
          variant="large"
          placeholder="0xcafe...b0ba"
          spellCheck={false}
          error={!!targetAddressInputError}
          message={targetAddressInputError}
          value={target}
          onChange={onTargetChange}
          sx={{ mt: 2 }}
          labelRight={
            <motion.div
              key={targetSymbol + "inner"}
              sx={{
                display: "flex",
                alignItems: "center",
                height: "100%",
                backgroundColor: "background",
                pl: 2,
                mt: 2,
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {targetSymbol && (
                <TokenIcon
                  scale={2.5}
                  token={getTargetUnderlying(targetSymbol) || targetSymbol}
                  protocol={getTickerMetadata(targetToTicker(targetSymbol))?.icon}
                />
              )}{" "}
              <span sx={{ pl: 1, fontSize: 1 }}>{targetSymbol}</span>
            </motion.div>
          }
        />

        <AnimatePresence>
          {isOwnableFactory && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
            >
              <Alert title="Rolling Liquidity Vault-Compatible" variant="info" sx={{ mt: 3 }}>
                This transaction will also deploy a RLV, which will allow LPs to take a passive position
                providing liquidity for all future Series sponsored using this adapter.
              </Alert>
              <Grid
                sx={{
                  gridTemplateRows: "auto 1fr",
                  gridTemplateColumns: "40% 1fr",
                  gridAutoFlow: "column",
                  gridColumnGap: 2,
                  gridRowGap: 2,
                }}
              >
                <Label htmlFor="target-duration" variant="text.default" sx={{ mt: 3, ...labelStyle }}>
                  <WithTooltip content="The rolling duration becomes the permanent term size in future RLV rolls.">
                    Rolling Duration
                  </WithTooltip>
                </Label>
                <div sx={{ position: "relative" }}>
                  <Input
                    id="target-duration"
                    type="number"
                    variant="large"
                    error={!!targetDurationInputError}
                    message={targetDurationInputError}
                    min={1}
                    value={targetDuration}
                    onChange={onTargetDurationChange}
                    sx={{ pr: "7rem" }}
                  />
                  <Flex
                    sx={{
                      fontSize: 1,
                      position: "absolute",
                      pointerEvents: "none",
                      height: "100%",
                      top: "2rem",
                      right: "1rem",
                    }}
                  >
                    {factoryParams?.mode === "Monthly" ? "months" : "weeks"}
                  </Flex>
                </div>

                <Label htmlFor="reward-recipient" variant="text.default" sx={{ mt: 3, ...labelStyle }}>
                  <WithTooltip content="Rewards accumulated on the YTs held in the RLV will be sent to this address.">
                    Reward Recipient
                  </WithTooltip>
                </Label>
                <div>
                  <Input
                    id="reward-recipient"
                    variant="large"
                    placeholder="0xfeed...f00d"
                    spellCheck={false}
                    error={!!rewardRecipientInputError}
                    message={rewardRecipientInputError}
                    value={rewardRecipient}
                    onChange={onRewardRecipientChange}
                  />
                </div>
              </Grid>
            </motion.div>
          )}
        </AnimatePresence>

        <Accordion.Root sx={{ mt: 3 }}>
          <Accordion.Item title="Advanced" value="advanced">
            <Label htmlFor="data" variant="text.default" sx={labelStyle}>
              <WithTooltip content="Additional data to be passed to the adapter constructor.">
                Data
              </WithTooltip>
            </Label>
            <div sx={{ pb: 5 }}>
              <Input
                id="data"
                variant="large"
                placeholder="0x"
                spellCheck={false}
                value={data}
                onChange={onDataChange}
                error={!!dataInputError}
                message={dataInputError}
              />
            </div>
          </Accordion.Item>
        </Accordion.Root>

        <Accordion.Root sx={{ mt: 3 }} value={accordionState.params ? ["params"] : []}>
          <Accordion.Item
            title="Factory Params"
            value="params"
            onClick={toggleParamAccordion}
            disabled={!factoryParams}
          >
            {factoryParams ? (
              <PreviewTx.Root>
                <PreviewTx.InfoRow title="Mode" value={factoryParams.mode} />
                <PreviewTx.InfoRow
                  title="Min/Max Maturity"
                  value={`${dayjs.duration(factoryParams.minm).humanize()} / ${dayjs
                    .duration(factoryParams.maxm)
                    .humanize()}`}
                />
                <PreviewTx.InfoRow
                  title={
                    <WithTooltip content="The amount that must be staked when a series is sponsored. It is rewarded to whomever settles that series.">
                      Stake Size
                    </WithTooltip>
                  }
                  value={factoryParams.stakeSize.toFormat(3)}
                  unit={factoryParams.stakeSymbol}
                />
                <PreviewTx.InfoRow
                  title={
                    <WithTooltip content="The issuance fee is the fee charged when users issue new PTs and YTs for a series. They are awarded to whomever settles that series. The purpose of the issuance fee is to incentivize proactive series sponsorship.">
                      Issuance Fee
                    </WithTooltip>
                  }
                  value={factoryParams.ifee.toFormat(3)}
                  unit="%"
                />
                <PreviewTx.InfoRow
                  title={
                    <WithTooltip content="The percentage of the total principal that is reserved from YT holders if the interest rates ever fall below zero.">
                      Tilt
                    </WithTooltip>
                  }
                  value={factoryParams.tilt.toFormat(3)}
                  unit="%"
                />
                {factoryParams.guard && guarded ? (
                  <PreviewTx.InfoRow
                    title={
                      <WithTooltip content="The maximum amount of target adapters deployed by this factory are allowed to issue, in USD.">
                        Issuance Cap
                      </WithTooltip>
                    }
                    value={`$${factoryParams.guard.toFormat(2)}`}
                  />
                ) : undefined}
              </PreviewTx.Root>
            ) : undefined}
          </Accordion.Item>
        </Accordion.Root>

        <Button
          variant="primaryLarge"
          onClick={deploy}
          disabled={buttonDisabled}
          loading={isButtonLoading}
          sx={{ mt: 3 }}
        >
          {buttonText}
        </Button>

        <Accordion.Root sx={{ mt: 3 }} value={accordionState.addresses ? ["addresses"] : []}>
          <Accordion.Item
            title="Addresses"
            value="addresses"
            onClick={toggleAddressAccordion}
            disabled={!factoryParams}
          >
            {factoryParams ? (
              <Grid sx={{ pt: 2, rowGap: 3 }}>
                <Addresses
                  addresses={[
                    { address: factory ?? "", title: "Factory" },
                    { address: factoryParams.stake, title: "Stake" },
                    { address: factoryParams.oracle, title: "Oracle" },
                  ]}
                />
              </Grid>
            ) : undefined}
          </Accordion.Item>
        </Accordion.Root>
      </Flex>
    </Dialog.Content>
  );
}

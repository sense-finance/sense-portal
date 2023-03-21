/** @jsxImportSource theme-ui */
import { ChangeEvent, useEffect, useReducer, useState } from "react";
import { ethers } from "ethers";
import { Flex, Grid, Label, ThemeUICSSObject } from "theme-ui";
import BigNumber from "bignumber.js";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { isAddress } from "ethers/lib/utils";
import { Combobox } from "@headlessui/react";

import * as Dialog from "@/components/Dialog";
import * as Accordion from "@/components/Accordion";
import * as PreviewTx from "@/components/PreviewTx";
import Input, { InputErrorMessage } from "@/components/Input";
import Button from "@/components/Button";
import { Addresses } from "@/components/pool/Shared";

import { getContract, getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { ethersToBn } from "@/lib/bignumber";
import { BASE_PRECISION, FACTORIES } from "@/lib/constants";
import { dayjs } from "@/lib/dayjs";
import {
  doNothing,
  formatTargetSymbol,
  getTargetUnderlying,
  getTickerMetadata,
  targetToTicker,
} from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import TokenIcon from "../TokenIcon";
import WithTooltip from "../WithTooltip";
import { useSenseState } from "@/lib/hooks/chain/protocol";
import log from "@/lib/logger";
import useAccountsStore from "@/stores/accounts";
import useTransactionsStore from "@/stores/transactions";
import { AdapterMode } from "@/types/models";
import { Alert } from "../Alert";
import useSWR from "swr";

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

const labelStyle: ThemeUICSSObject = {
  fontSize: 1,
  fontWeight: "light",
  color: "mutedNeutral",
  fontFamily: "heading",
};

const inputRightStyle: ThemeUICSSObject = {
  position: "absolute",
  right: "0.1rem",
  top: "0.1rem",
  display: "flex",
  alignItems: "center",
  height: "calc(100% - 0.2rem)",
  backgroundColor: "background",
  px: 2,
  borderTopRightRadius: "medium",
  borderBottomRightRadius: "medium",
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

  const [selectedFactory, setSelectedFactory] = useState<{ name: string | null; address: string } | null>(
    null
  );
  const [target, setTarget] = useState<{ symbol: string | null; address: string } | null>(null);
  const [data, setData] = useState("");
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

  const { data: supportedTargets = [] } = useSWR(
    selectedFactory !== null ? `supportedTargets/${selectedFactory.address}` : undefined,
    async () => {
      if (!selectedFactory || !isAddress(selectedFactory.address)) return [];

      const factory = await getContractByAddressAndAbi(selectedFactory.address, "OwnableERC4626Factory");
      const evts = await factory.queryFilter(factory.filters.TargetSupported(null, null));

      const targetsSupported = evts.reduce((acc, evt) => {
        if (!evt.args) return acc;
        if (evt.args.supported) {
          acc.add(evt.args.target);
        } else {
          acc.delete(evt.args.target);
        }
        return acc;
      }, new Set<string>());

      const tokenBuilder = await getContractBuilder("Token");
      return await Promise.all(
        [...targetsSupported].map(async (t) => {
          const symbol = await tokenBuilder(t)
            .symbol()
            .catch((_e) => null);
          return { symbol, address: t };
        })
      );
    }
  );
  const [targetQuery, setTargetQuery] = useState("");
  const filteredTargets =
    targetQuery === ""
      ? supportedTargets
      : supportedTargets.filter(
          (t) =>
            t.symbol.toLowerCase().includes(targetQuery.toLowerCase()) ||
            t.address.toLowerCase().includes(targetQuery.toLowerCase())
        );

  const [factoryQuery, setFactoryQuery] = useState("");

  const filteredFactory =
    factoryQuery === ""
      ? FACTORIES
      : FACTORIES.filter((factory) => {
          return (
            factory.address.toLowerCase().includes(factoryQuery.toLowerCase()) ||
            factory.name.toLowerCase().includes(factoryQuery.toLowerCase())
          );
        });

  const onFactoryChange = async (address: string) => {
    setFactoryParams(undefined);
    setLoading(true);
    setFactoryAddressInputError(undefined);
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
          previewAdapterAndRollerDeploy(address, target?.address, rewardRecipient, targetDuration, data);
        } catch (_e) {
          setIsOwnableFactory(false);
          previewAdapterDeploy(address, target?.address, data);
        }
      } else if (params && !factorySupported) {
        setFactoryAddressInputError(FACTORY_NOT_SUPPORTED_ERROR);
      } else {
        setFactoryAddressInputError(INVALID_FACTORY_ERROR);
      }
    } else if (!isValid && address && address.length > 0) {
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

  const onTargetChange = async (newTarget: string) => {
    setTargetAddressInputError(undefined);

    const isValid = isAddress(newTarget);
    if (!isValid && newTarget.length > 0) {
      setTargetAddressInputError(INVALID_ADDRESS_ERROR);
    } else if (isValid) {
      isOwnableFactory
        ? previewAdapterAndRollerDeploy(
            selectedFactory?.address,
            newTarget,
            rewardRecipient,
            targetDuration,
            data
          )
        : previewAdapterDeploy(selectedFactory?.address, newTarget, data);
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
      previewAdapterAndRollerDeploy(
        selectedFactory?.address,
        target?.address,
        rewardRecipient,
        newTargetDuration,
        data
      );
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
      previewAdapterAndRollerDeploy(
        selectedFactory?.address,
        target?.address,
        newRecipient,
        targetDuration,
        data
      );
    }
  };

  const onDataChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const newData = event.target.value;
    setDataInputError(undefined);
    setData(newData);
    if (newData.length === 0 || (ethers.utils.isHexString(newData) && newData.length % 2 === 0)) {
      isOwnableFactory
        ? previewAdapterAndRollerDeploy(
            selectedFactory?.address,
            target?.address,
            rewardRecipient,
            targetDuration,
            newData
          )
        : previewAdapterDeploy(selectedFactory?.address, target?.address, newData);
    } else {
      setDataInputError(INVALID_DATA_ERROR);
    }
  };

  async function previewAdapterDeploy(
    factory: string | undefined,
    target: string | undefined,
    data: string
  ): Promise<void> {
    if (
      !factory ||
      !target ||
      !isAddress(factory) ||
      !isAddress(target) ||
      !ethers.utils.isHexString(data) ||
      data.length % 2 !== 0
    )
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
    factory: string | undefined,
    target: string | undefined,
    rewardRecipient: string,
    targetDuration: string,
    data: string
  ): Promise<void> {
    if (
      !factory ||
      !target ||
      !isAddress(factory) ||
      !isAddress(target) ||
      (rewardRecipient !== "" && !isAddress(rewardRecipient)) ||
      isNaN(parseInt(targetDuration)) ||
      (data !== "" && !ethers.utils.isHexString(data)) ||
      data.length % 2 !== 0
    )
      return;
    setLoading(true);
    const deployer = await getContract("RollerAdapterDeployer");
    try {
      await deployer.callStatic.deploy(
        factory,
        target,
        data.length === 0 ? "0x" : data,
        rewardRecipient.length === 0 ? "0x" : rewardRecipient,
        parseInt(targetDuration)
      );
    } catch (e) {
      console.error(`Couldn't preview deploying adapter and RLV: ${e}`);
      setTargetAddressInputError(UNSUPPORTED_TARGET_ERROR);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (!target || target.symbol !== null || !isAddress(target.address)) return;
    getContractByAddressAndAbi(target.address, "Token")
      .then((t) => t.symbol())
      .then((symbol) => setTarget({ ...target, symbol }))
      .catch(doNothing);
  }, [target]);

  const deploy = async () => {
    if (isOwnableFactory && invalidRLVParams)
      return log.warn(
        `Invalid RLV params target duration (got: ${targetDuration}) or reward recipient (got: ${rewardRecipient})`
      );
    if (selectedFactory === null) return log.warn("No selected factory");
    if (target === null) return log.warn("No selected target");
    toggleIsDeployPending();
    const _data = data.length === 0 ? "0x" : data;
    const deployFunc = isOwnableFactory
      ? () =>
          getContract("RollerAdapterDeployer", true).then((d) =>
            d.deploy(
              selectedFactory.address,
              target.address,
              _data,
              rewardRecipient,
              parseInt(targetDuration)
            )
          )
      : () =>
          getContract("Periphery", true).then((p) =>
            p.deployAdapter(selectedFactory.address, target.address, _data)
          );
    track(
      deployFunc,
      `Deploy ${target.symbol} adapter${isOwnableFactory ? " and RLV" : ""}.`,
      `Sense was unable to deploy ${target.symbol} adapter${isOwnableFactory ? " and RLV" : ""}.`,
      {
        mined: () => {
          setTarget(null);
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
    !selectedFactory ||
    (isOwnableFactory && invalidRLVParams);
  const isButtonLoading = isDeployPending;

  const buttonText = !currentAccount ? "Connect your wallet" : "Deploy Adapter";
  return (
    <Dialog.Content
      aria-label="add adapter"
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
        <div sx={{ position: "relative", mt: 2 }}>
          <Combobox
            value={selectedFactory}
            onChange={(f) => {
              setSelectedFactory(f);
              onFactoryChange(f !== null ? f.address : "");
            }}
            nullable
          >
            <Combobox.Button as="div" sx={{ position: "relative" }}>
              <Combobox.Input
                id="factory"
                sx={{
                  variant: "forms.large",
                  width: "100%",
                  pr: selectedFactory?.name ? 9 : 0,
                }}
                data-error={!!factoryAddressInputError}
                placeholder="0xdead...beef"
                onChange={(event) => setFactoryQuery(event.target.value)}
                onBlur={(event) => {
                  const address = event.target.value;
                  if (address === selectedFactory?.address) return;
                  setSelectedFactory({ address: event.target.value, name: null });
                  onFactoryChange(event.target.value);
                }}
                autoComplete="off"
                spellCheck={false}
                displayValue={(f: typeof selectedFactory) => (f !== null ? f.address : "")}
              />
              <motion.div
                key={selectedFactory?.name + "inner"}
                sx={inputRightStyle}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {selectedFactory?.name}
              </motion.div>
            </Combobox.Button>
            <InputErrorMessage error={!!factoryAddressInputError} message={factoryAddressInputError} />
            <Combobox.Options sx={{ variant: "forms.combobox.options" }}>
              {factoryQuery.length > 0 && (
                <Combobox.Option
                  value={{ address: factoryQuery, name: null }}
                  sx={{ variant: "forms.combobox.option" }}
                >
                  {factoryQuery}
                </Combobox.Option>
              )}
              {filteredFactory.map((factory) => (
                <Combobox.Option
                  key={factory.address}
                  value={factory}
                  sx={{ variant: "forms.combobox.option" }}
                >
                  <div sx={{ fontSize: 2 }}>{factory.name}</div>
                  <div sx={{ fontSize: 0 }}>{factory.address}</div>
                </Combobox.Option>
              ))}
            </Combobox.Options>
          </Combobox>
        </div>

        <Label htmlFor="target" variant="text.default" sx={{ mt: 3, ...labelStyle }}>
          Choose Target
        </Label>
        <div sx={{ position: "relative", mt: 2 }}>
          <Combobox
            value={target}
            onChange={(t) => {
              setTarget(t);
              if (t?.address) onTargetChange(t.address);
            }}
            nullable
          >
            <Combobox.Button as="div" sx={{ position: "relative" }}>
              <Combobox.Input
                id="target"
                sx={{
                  variant: "forms.large",
                  width: "100%",
                  pr: target?.symbol ? 9 : 0,
                }}
                data-error={!!targetAddressInputError}
                placeholder="0xcafe...b0ba"
                onChange={(event) => setTargetQuery(event.target.value)}
                onBlur={(event) => {
                  const address = event.target.value;
                  if (address === target?.address) return;
                  setTarget({ address, symbol: null });
                  onTargetChange(address);
                }}
                autoComplete="off"
                spellCheck={false}
                displayValue={(t: typeof target) => (t === null ? "" : t.address)}
              />
              <motion.div
                key={target?.symbol + "inner"}
                sx={inputRightStyle}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {target?.symbol && (
                  <>
                    <TokenIcon
                      scale={2.5}
                      token={getTargetUnderlying(target.symbol) || target.symbol}
                      protocol={getTickerMetadata(targetToTicker(target.symbol))?.icon}
                    />{" "}
                    <span sx={{ pl: 1, fontSize: 1 }}>{formatTargetSymbol(target.symbol)}</span>
                  </>
                )}
              </motion.div>
            </Combobox.Button>
            <InputErrorMessage error={!!targetAddressInputError} message={targetAddressInputError} />
            {(targetQuery.length > 0 || filteredTargets.length > 0) && (
              <Combobox.Options sx={{ variant: "forms.combobox.options" }}>
                {targetQuery.length > 0 && (
                  <Combobox.Option
                    value={{ address: targetQuery, symbol: null }}
                    sx={{ variant: "forms.combobox.option" }}
                  >
                    {targetQuery}
                  </Combobox.Option>
                )}
                {filteredTargets.map((target) => (
                  <Combobox.Option
                    key={target.address}
                    value={target}
                    sx={{ variant: "forms.combobox.option" }}
                  >
                    <div sx={{ fontSize: 2, display: "flex" }}>
                      <TokenIcon
                        scale={1.6}
                        token={getTargetUnderlying(target.symbol) || target.symbol}
                        protocol={getTickerMetadata(targetToTicker(target.symbol))?.icon}
                      />
                      <span sx={{ ml: 2 }}>{formatTargetSymbol(target.symbol)}</span>
                    </div>
                    <div sx={{ fontSize: 0 }}>{target.address}</div>
                  </Combobox.Option>
                ))}
              </Combobox.Options>
            )}
          </Combobox>
        </div>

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
                    { address: selectedFactory !== null ? selectedFactory.address : "", title: "Factory" },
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

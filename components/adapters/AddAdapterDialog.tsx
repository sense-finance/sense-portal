/** @jsxImportSource theme-ui */
import { ChangeEvent, RefObject, useEffect, useReducer, useRef, useState } from "react";
import { ethers } from "ethers";
import { Flex, Grid, Heading, Label } from "theme-ui";
import BigNumber from "bignumber.js";
import { useBreakpointIndex } from "@theme-ui/match-media";

import * as Dialog from "@/components/Dialog";
import * as Accordion from "@/components/Accordion";
import * as PreviewTx from "@/components/PreviewTx";
import Input from "@/components/Input";
import Button from "@/components/Button";
import { Addresses } from "@/components/pool/Shared";

import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { ethersToBn } from "@/lib/bignumber";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";
import { dayjs } from "@/lib/dayjs";
import { getTargetUnderlying, getTickerMetadata, targetToTicker } from "@/lib/utils";
import { motion } from "framer-motion";
import TokenIcon from "../TokenIcon";
import WithTooltip from "../WithTooltip";
import { useSenseState } from "@/lib/hooks/chain/protocol";
import log from "@/lib/logger";
import useAccountsStore from "@/stores/accounts";
import useTransactionsStore from "@/stores/transactions";

const INVALID_ADDRESS_ERROR = "Please enter a valid address.";
const INVALID_FACTORY_ERROR = "Please enter a valid factory.";
const FACTORY_NOT_SUPPORTED_ERROR = "Factory is not supported. Please choose another factory.";
const UNSUPPORTED_TARGET_ERROR = "This target is not supported. Please try another target.";

interface FactoryParams {
  oracle: string;
  stake: string;
  stakeSize: BigNumber;
  stakeSymbol: string;
  minm: number;
  maxm: number;
  ifee: BigNumber;
  mode: number;
  tilt: BigNumber;
  guard: BigNumber;
}

export default function AddAdapterDialog(): JSX.Element {
  const bpi = useBreakpointIndex();
  const { currentAccount } = useAccountsStore();

  const [factoryAddressInputError, setFactoryAddressInputError] = useState<string | undefined>();
  const [targetAddressInputError, setTargetAddressInputError] = useState<string | undefined>();
  const [factoryParams, setFactoryParams] = useState<FactoryParams | undefined>();

  const [factory, setFactory] = useState<string | undefined>();
  const [target, setTarget] = useState<string | undefined>();
  const [targetSymbol, setTargetSymbol] = useState<string | undefined>();

  const [loading, setLoading] = useState<boolean>(false); // whether we are currently doing some background fetches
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

  const validateFactory = async (event: ChangeEvent<HTMLInputElement>) => {
    const address = event.target.value;
    setFactoryParams(undefined);
    setFactory(address);
    setLoading(true);
    setFactoryAddressInputError(undefined);
    const isValid = ethers.utils.isAddress(address);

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
          mode: params.mode === 0 ? "Monthly" : "Weekly",
          stakeSymbol,
          stakeSize: ethersToBn(params.stakeSize, stakeDecimals),
          ifee: ethersToBn(params.ifee, SENSE_FIXED_PRECISION).times(100),
          tilt: ethersToBn(params.tilt, SENSE_FIXED_PRECISION).times(100),
          guard: params.guard && ethersToBn(params.guard, SENSE_FIXED_PRECISION),
        };
        setFactoryParams(factoryParams);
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
      target && validateTarget(target);
    } else {
      setWasAddressesOpen(accordionState.addresses);
      setAccordionState({ params: false, addresses: false });
    }
  }, [factoryParams]);

  const onTargetChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const newTarget = event.target.value;
    setTarget(newTarget);
    if (!factory) return;
    validateTarget(newTarget);
  };

  const validateTarget = async (target: string) => {
    setLoading(true);
    setTargetAddressInputError(undefined);
    const isValid = ethers.utils.isAddress(target);
    const periphery = await getContract("Periphery");

    if (isValid) {
      try {
        const targetContract = await getContractByAddressAndAbi(target, "Token");
        const targetSymbol = await targetContract.symbol();
        setTargetSymbol(targetSymbol);
        await periphery.callStatic.deployAdapter(factory, target, "0x");
      } catch (e) {
        setTargetAddressInputError(UNSUPPORTED_TARGET_ERROR);
      }
    } else if (!isValid && target.length > 0) {
      setTargetAddressInputError(INVALID_ADDRESS_ERROR);
    }

    if (!isValid || target.length === 0) {
      setTargetSymbol(undefined);
    }

    setLoading(false);
  };

  const deployAdapter = async () => {
    toggleIsDeployPending();
    const periphery = await getContract("Periphery", true);
    track(
      () => periphery.deployAdapter(factory, target, "0x"),
      `Deploy ${targetSymbol} adapter.`,
      `Sense was unable to deploy ${targetSymbol} adapter.`,
      {
        mined: () => {
          setTarget(undefined);
        },
        error: (error) => log.error(`Error deploying adapter: ${JSON.stringify(error)}`),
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
    !target ||
    !factory;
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
        <Label
          htmlFor="factory"
          variant="text.default"
          sx={{ fontSize: 1, fontWeight: "light", color: "mutedNeutral", fontFamily: "heading" }}
        >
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
          onChange={validateFactory}
        />

        <Label
          htmlFor="target"
          variant="text.default"
          sx={{ fontSize: 1, fontWeight: "light", color: "mutedNeutral", mt: 3, fontFamily: "heading" }}
        >
          Choose Target
        </Label>
        <Input
          id="target"
          variant="large"
          placeholder="0xcafe...b0ba"
          spellCheck={false}
          error={!!targetAddressInputError}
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
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          sx={{ mt: 2, fontSize: 1, color: "error" }}
        >
          {targetAddressInputError}
        </motion.div>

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
          onClick={deployAdapter}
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

/// <reference types="cypress" />
// ***********************************************************
// This example plugins/index.js can be used to load plugins
//
// You can change the location of this file or turn off loading
// the plugins file with the 'pluginsFile' configuration option.
//
// You can read more here:
// https://on.cypress.io/plugins-guide
// ***********************************************************

// This function is called when a project is opened or re-opened (e.g. due to
// the project's config changing)

import dotenv from "dotenv";
import { ethers } from "ethers";
import Dotenv from "dotenv-webpack";
import webpackPreprocessor from "@cypress/webpack-batteries-included-preprocessor";

import { findAddress, findAbi, getContract, setAddressOverride } from "@/lib/contracts";
import { SupportedNetworks } from "@/lib/constants";
import { getVersion } from "@/lib/network";
import { dayjs } from "@/lib/dayjs";

import { getTestnetProvider, startImpersonation, stopImpersonation } from "../common/provider";
import { mintTokens, sendETH } from "../common/token";
import {
  ACTIVE_SERIES,
  ETH_WHALE,
  SENSE_ADMIN,
  WHALE_BY_TOKEN,
  SPACE_FACTORY_1_5_0,
} from "../common/constants";

dotenv.config();

module.exports = (on, config) => {
  const webpackProcessorOpts = webpackPreprocessor.defaultOptions;
  webpackProcessorOpts.typescript = "typescript";
  webpackProcessorOpts.webpackOptions.plugins = [new Dotenv()];

  // Workaround for webpack issue with 'publicPath': https://github.com/cypress-io/cypress/issues/18435
  // Not sure what triggers this issue, but as suggested by others setting publicPath to ' ' fixes it
  const publicPath = " ";
  let outputOptions;
  Object.defineProperty(webpackProcessorOpts.webpackOptions, "output", {
    get: () => {
      return { ...outputOptions, publicPath };
    },
    set: (x) => {
      outputOptions = x;
    },
  });

  on("file:preprocessor", webpackPreprocessor(webpackProcessorOpts));

  // Utilities
  on("task", {
    findAddress({ name }) {
      return findAddress(name, SupportedNetworks.ETH_LOCALHOST);
    },
  });

  // Backend admin
  on("task", {
    async setGuarded({ guarded }) {
      await startImpersonation(ETH_WHALE);
      const whale = getTestnetProvider().getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "10");
      await stopImpersonation(ETH_WHALE);

      await startImpersonation(SENSE_ADMIN);
      const signer = getTestnetProvider().getSigner(SENSE_ADMIN);
      const divider = (await getContract("Divider")).connect(signer);
      await divider.setGuarded(guarded).then((tx) => tx.wait());
      await stopImpersonation(SENSE_ADMIN);
      // Cypress expects the return value for tasks to be null rather than undefined if there's nothing to return
      return null;
    },

    async setGuard({ adapter, cap }) {
      await startImpersonation(SENSE_ADMIN);
      const signer = getTestnetProvider().getSigner(SENSE_ADMIN);
      const divider = (await getContract("Divider")).connect(signer);

      const version = await getVersion(SupportedNetworks.ETH_LOCALHOST);

      const [tokenAbi, wethAddress] = await Promise.all([
        findAbi("Token", version),
        findAddress("WETH", SupportedNetworks.ETH_LOCALHOST),
      ]);
      const weth = new ethers.Contract(wethAddress, tokenAbi, signer);
      const wethDecimals = await weth.decimals();

      await divider
        .setGuard(adapter, typeof cap === "string" ? ethers.utils.parseUnits(cap, wethDecimals) : cap)
        .then((tx) => tx.wait());

      await stopImpersonation(SENSE_ADMIN);
      // Cypress expects the return value for tasks to be null rather than undefined if there's nothing to return
      return null;
    },

    async deployPool() {
      await startImpersonation(SENSE_ADMIN);

      const provider = getTestnetProvider();
      const signer = provider.getSigner(SENSE_ADMIN);

      const contracts = await Promise.all([getContract("Periphery"), getContract("SpaceFactory")]);
      const [periphery, spaceFactory] = contracts.map((c) => c.connect(signer));

      const version = await getVersion(SupportedNetworks.ETH_MAINNET);

      const [tokenAbi, wethAddress] = await Promise.all([
        findAbi("Token", version),
        findAddress("WETH", SupportedNetworks.ETH_MAINNET),
      ]);
      const weth = new ethers.Contract(wethAddress, tokenAbi, signer);

      // Give the admin enough tokens to be able to stake.
      await mintTokens(provider, wethAddress, SENSE_ADMIN, ethers.BigNumber.from("1000000000000000000"));

      const adapterAddress = ACTIVE_SERIES.ADAPTER_ADDRESS;
      const adapterAbi = ["function getStakeAndTarget() public view returns (address, address, uint256)"];

      const adapter = new ethers.Contract(adapterAddress, adapterAbi, signer);
      const [, stakeAddress] = await adapter.getStakeAndTarget();

      const stake = new ethers.Contract(stakeAddress, tokenAbi, signer);
      await stake.approve(periphery.address, ethers.constants.MaxUint256).then((tx) => tx.wait());

      const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY_SECONDS).utc().add(4, "month").unix();
      await periphery.sponsorSeries(adapterAddress, maturity, true).then((tx) => tx.wait());

      const [poolAddress, spaceAbi] = await Promise.all([
        spaceFactory.pools(adapterAddress, maturity),
        findAbi("Space", version),
      ]);
      const pool = new ethers.Contract(poolAddress, spaceAbi, signer);
      await pool.approve(periphery.address, ethers.constants.MaxUint256).then((tx) => tx.wait());

      const wethDecimals = await weth.decimals();
      await periphery
        .addLiquidityFromUnderlying(
          adapterAddress,
          maturity,
          ethers.utils.parseUnits("0.1", wethDecimals),
          1,
          0
        )
        .then((t) => t.wait());

      await stopImpersonation(SENSE_ADMIN);

      return null;
    },

    async deployAutoRoller({ target, underlying }) {
      await startImpersonation(SENSE_ADMIN);
      const provider = getTestnetProvider();
      const signer = provider.getSigner(SENSE_ADMIN);

      // Fund the sense adming with enough tokens to be able to pay gas fees.
      await startImpersonation(ETH_WHALE);
      const whale = provider.getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "100");
      await stopImpersonation(ETH_WHALE);

      const {
        abi: mockAdapterAbi,
        bytecode: { object: mockAdapterBytes },
      } = await import("../fixtures/MockAdapter.json").then((module) => module.default);

      const {
        abi: autoRollerAbi,
        bytecode: { object: autoRollerBytes },
      } = await import("../fixtures/AutoRoller.json").then((module) => module.default);

      const {
        abi: utilsAbi,
        bytecode: { object: utilsBytes },
      } = await import("../fixtures/RollerUtils.json").then((module) => module.default);

      const {
        abi: rollerPeripheryAbi,
        bytecode: { object: rollerPeripheryBytes },
      } = await import("../fixtures/RollerPeriphery.json").then((module) => module.default);

      const divider = (await getContract("Divider")).connect(signer);
      const periphery = (await getContract("Periphery")).connect(signer);
      const vault = await getContract("Vault");

      // Space factory that'll deploy space pools compliant with the Auto Roller
      // (as of writing this it hasn't yet been added to the Periphery via admin action)
      const newSpaceFactoryAddress = SPACE_FACTORY_1_5_0;
      await periphery.setSpaceFactory(newSpaceFactoryAddress).then((tx) => tx.wait());
      setAddressOverride("SpaceFactory", newSpaceFactoryAddress);

      const mockAdapterFactory = new ethers.ContractFactory(mockAdapterAbi, mockAdapterBytes, signer);
      const utilsFactory = new ethers.ContractFactory(utilsAbi, utilsBytes, signer);
      const rollerPeripheryFactory = new ethers.ContractFactory(
        rollerPeripheryAbi,
        rollerPeripheryBytes,
        signer
      );
      const autoRollerFactory = new ethers.ContractFactory(autoRollerAbi, autoRollerBytes, signer);

      const mockAdapter = await mockAdapterFactory.deploy(divider.address, target, underlying, {
        oracle: ethers.constants.AddressZero,
        stake: underlying, // While stake is the underlying, b/c we set stakeSize to 0, no underlying is actually needed to sponsor
        stakeSize: 0,
        minm: 0,
        maxm: 999999999,
        mode: 0,
        tilt: 0,
        level: 31,
      });

      await mockAdapter.deployTransaction.wait();
      const utils = await utilsFactory.deploy();
      await utils.deployTransaction.wait();
      const rollerPeriphery = await rollerPeripheryFactory.deploy();
      await rollerPeriphery.deployTransaction.wait();

      const autoRoller = await autoRollerFactory.deploy(
        target,
        divider.address,
        periphery.address,
        newSpaceFactoryAddress,
        vault.address,
        mockAdapter.address,
        utils.address,
        mockAdapter.address
      );
      await autoRoller.deployTransaction.wait();

      setAddressOverride("AutoRoller", autoRoller.address);
      await mockAdapter.setIsTrusted(autoRoller.address, true).then((tx) => tx.wait());
      await periphery.onboardAdapter(mockAdapter.address, true).then((tx) => tx.wait());
      await divider.setGuard(mockAdapter.address, ethers.constants.MaxUint256).then((tx) => tx.wait());

      await mintTokens(provider, target, SENSE_ADMIN, ethers.utils.parseEther("1000000"));
      const version = await getVersion(SupportedNetworks.ETH_MAINNET);
      const tokenAbi = await findAbi("Token", version);
      const wstETHContract = new ethers.Contract(target, tokenAbi, signer);
      await wstETHContract.approve(autoRoller.address, ethers.constants.MaxUint256).then((tx) => tx.wait());
      await rollerPeriphery
        .approve(wstETHContract.address, autoRoller.address, ethers.constants.MaxUint256)
        .then((tx) => tx.wait());

      await autoRoller.roll();

      const [cooldown, lastSettle, maturity, spaceFactoryAbi, spaceAbi] = await Promise.all([
        autoRoller.cooldown(),
        autoRoller.lastSettle(),
        autoRoller.maturity(),
        findAbi("SpaceFactory", version),
        findAbi("Space", version),
      ]);

      const spaceFactory = new ethers.Contract(newSpaceFactoryAddress, spaceFactoryAbi, signer);
      const [spaceAddress, series] = await Promise.all([
        spaceFactory.pools(mockAdapter.address, maturity),
        divider.series(mockAdapter.address, maturity),
      ]);
      const spaceContract = new ethers.Contract(spaceAddress, spaceAbi, signer);
      const poolId = await spaceContract.getPoolId();

      await stopImpersonation(SENSE_ADMIN);

      return {
        rollerPeriphery: {
          id: rollerPeriphery.address,
        },
        autoRoller: {
          id: autoRoller.address,
          cooldown: cooldown.toString(),
          lastSettle: lastSettle.toString(),
          pool: {
            poolId: poolId.toString(),
            address: spaceAddress,
            series: {
              id: `${mockAdapter.address}-${maturity}`,
              yt: series.yt,
              pt: series.pt,
              adapter: mockAdapter.address,
              target,
              underlying,
            },
          },
        },
      };
    },

    async mintARShares({ autoRollerAddress, recipient, amount }) {
      await startImpersonation(SENSE_ADMIN);
      const provider = getTestnetProvider();
      const signer = provider.getSigner(SENSE_ADMIN);

      const { abi: autoRollerAbi } = await import("../fixtures/AutoRoller.json").then(
        (module) => module.default
      );

      const autoRollerContract = new ethers.Contract(autoRollerAddress, autoRollerAbi, signer);
      await autoRollerContract
        .mint(ethers.utils.parseEther(amount.toString()), recipient)
        .then((tx) => tx.wait());

      await stopImpersonation(SENSE_ADMIN);

      return null;
    },

    async mintTokens({ tokenAddress, recipient, amount }) {
      let address;
      if (ethers.utils.isAddress(tokenAddress)) {
        address = tokenAddress;
      } else {
        address = await findAddress(tokenAddress, SupportedNetworks.ETH_MAINNET);
      }
      const provider = getTestnetProvider();

      const whaleAddress = WHALE_BY_TOKEN[address];
      if (whaleAddress) {
        await startImpersonation(whaleAddress);

        const signer = provider.getSigner(whaleAddress);
        const version = await getVersion(SupportedNetworks.ETH_MAINNET);
        const tokenAbi = await findAbi("Token", version);
        const tokenContract = new ethers.Contract(address, tokenAbi, signer);
        await tokenContract.transfer(recipient, ethers.BigNumber.from(amount)).then((tx) => tx.wait());

        await stopImpersonation(whaleAddress);
      } else {
        await mintTokens(provider, address, recipient, ethers.BigNumber.from(amount));
      }
      return null;
    },
  });

  config.env.TEST_MNEMONIC = process.env.TEST_MNEMONIC;
  config.env.ALCHEMY_KEY = process.env.ALCHEMY_KEY;
  return config;
};

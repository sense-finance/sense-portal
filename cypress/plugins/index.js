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

import { findAddress, findAbi, getContract } from "@/lib/contracts";
import { SupportedNetworks } from "@/lib/constants";
import { getVersion } from "@/lib/network";
import { dayjs } from "@/lib/dayjs";

import { getTestnetProvider, startImpersonation, stopImpersonation } from "../common/provider";
import { mintTokens } from "../common/token";
import { ACCOUNTS, ACTIVE_SERIES, SENSE_ADMIN } from "../common/constants";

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

  on("task", {
    async transferFromPeriphery({ address, amount }) {
      const peripheryAddress = await findAddress("Periphery", SupportedNetworks.ETH_LOCALHOST);
      const provider = getTestnetProvider();
      const alice = provider.getSigner(ACCOUNTS.ALICE);
      await startImpersonation(peripheryAddress);
      const signer = getTestnetProvider().getSigner(peripheryAddress);
      const periphery = (await getContract("Periphery")).connect(signer);

      const version = await getVersion(SupportedNetworks.ETH_LOCALHOST);

      const [tokenAbi, wstETHAddress] = await Promise.all([
        findAbi("ERC20", version),
        findAddress("wstETH", SupportedNetworks.ETH_LOCALHOST),
      ]);
      const wstETH = new ethers.Contract(wstETHAddress, tokenAbi, signer);

      const wstETHDecimals = await wstETH.decimals();
      const aliceAddress = await alice.getAddress();
      const [, wethAddress] = await Promise.all([
        findAbi("Token", version),
        findAddress("WETH", SupportedNetworks.ETH_LOCALHOST),
      ]);

      // Give the admin enough tokens to be able to stake.
      await mintTokens(provider, wethAddress, peripheryAddress, ethers.BigNumber.from("1000000000000000000"));

      await wstETH.approve(peripheryAddress, ethers.constants.MaxUint256).then((tx) => tx.wait());
      await wstETH
        .transferFrom(aliceAddress, peripheryAddress, ethers.utils.parseUnits("0.1", wstETHDecimals))
        .then((tx) => tx.wait());

      await stopImpersonation(periphery);

      return null;
    },
  });
  // Backend admin
  on("task", {
    async setGuarded({ guarded }) {
      await startImpersonation(SENSE_ADMIN);
      const signer = getTestnetProvider().getSigner(SENSE_ADMIN);
      const divider = (await getContract("Divider")).connect(signer);
      await divider.setGuarded(guarded).then((tx) => tx.wait());
      await stopImpersonation(SENSE_ADMIN);
      // Cypress expects the return value for tasks to be null rather than undefined if there's nothing to return
      return null;
    },
  });

  on("task", {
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

      const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY).utc().add(4, "month").unix();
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
  });

  on("task", {
    async mintTokens({ tokenName, recipient, amount }) {
      const tokenAddress = await findAddress(tokenName, SupportedNetworks.ETH_LOCALHOST);
      await mintTokens(getTestnetProvider(), tokenAddress, recipient, ethers.BigNumber.from(amount));
      return null;
    },
  });

  config.env.TEST_MNEMONIC = process.env.TEST_MNEMONIC;
  config.env.ALCHEMY_KEY = process.env.ALCHEMY_KEY;
  return config;
};

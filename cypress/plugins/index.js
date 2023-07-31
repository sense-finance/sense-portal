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

import fs from "fs/promises";
import dotenv from "dotenv";
import { ethers } from "ethers";
import Dotenv from "dotenv-webpack";
import BigNumber from "bignumber.js";
import webpackPreprocessor from "@cypress/webpack-batteries-included-preprocessor";

import { findAddress, findAbi, getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { SupportedNetworks, RLV_LAST_ROLLER_SLOT_NUMBER, BASE_PRECISION } from "@/lib/constants";
import { getVersion } from "@/lib/network";
import { dayjs } from "@/lib/dayjs";
import { bnToEthers } from "@/lib/bignumber";

import { getTestnetProvider, setTimestamp, startImpersonation, stopImpersonation } from "../common/provider";
import { mintTokens, sendETH } from "../common/token";
import {
  ACTIVE_SERIES,
  CDAI,
  ETH_WHALE,
  SENSE_ADMIN,
  WHALE_BY_TOKEN,
  PERMIT2,
  ZERO_EX_EXCHANGE_PROXY,
} from "../common/constants";
import { ETH_ADDR } from "../../lib/constants";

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
    async setTimestamp({ timestamp }) {
      await setTimestamp(timestamp);
      return null;
    },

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

    async settleRLV(rlvAddress) {
      await startImpersonation(ETH_WHALE);
      const provider = getTestnetProvider();
      const whale = provider.getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "1");
      await stopImpersonation(ETH_WHALE);

      await startImpersonation(SENSE_ADMIN);
      const signer = provider.getSigner(SENSE_ADMIN);

      const version = await getVersion(SupportedNetworks.ETH_LOCALHOST);
      const rlvAbi = await findAbi("AutoRoller", version);
      let rlv = new ethers.Contract(rlvAddress, rlvAbi, signer);

      const maturity = await rlv.maturity();
      const logs = await rlv
        .queryFilter(rlv.filters.Rolled(null, null, null, null))
        .then((logs) => logs.map((log) => rlv.interface.parseLog(log).args));
      const lastRollLog = logs.find((log) => log.nextMaturity.eq(maturity));

      await stopImpersonation(SENSE_ADMIN);

      const [lastRoller] = ethers.utils.defaultAbiCoder.decode(
        ["address"],
        await provider.getStorageAt(rlv.address, RLV_LAST_ROLLER_SLOT_NUMBER)
      );

      await setTimestamp(lastRollLog.nextMaturity.add(30).toHexString());
      await startImpersonation(lastRoller);
      rlv = new ethers.Contract(rlvAddress, rlvAbi, provider.getSigner(lastRoller));
      await rlv.settle().then((tx) => tx.wait());
      await stopImpersonation(lastRoller);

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

    async supportMockERC4626(factoryAddress) {
      await startImpersonation(ETH_WHALE);
      const whale = getTestnetProvider().getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "100");
      await stopImpersonation(ETH_WHALE);

      await startImpersonation(SENSE_ADMIN);
      const provider = getTestnetProvider();
      const signer = provider.getSigner(SENSE_ADMIN);
      const version = await getVersion(SupportedNetworks.ETH_MAINNET);

      const abi = await fs.readFile(`${__dirname}/../fixtures/contracts/MockERC4626.abi`);
      const initcode = await fs.readFile(`${__dirname}/../fixtures/contracts/MockERC4626.bin`);

      const targetFactory = new ethers.ContractFactory(JSON.parse(abi), initcode.toString(), signer);
      const target = await targetFactory.deploy(CDAI, "MockERC4626", "MockERC4626");
      await target.deployed();

      const factoryAbi = await findAbi("OwnableERC4626Factory", version);
      const factory = new ethers.Contract(factoryAddress, factoryAbi, signer);
      await factory.supportTarget(target.address, true);

      await stopImpersonation(SENSE_ADMIN);

      return target.address;
    },

    async sponsorSeries({ userAddress = SENSE_ADMIN }) {
      await startImpersonation(userAddress);

      const provider = getTestnetProvider();
      const signer = provider.getSigner(userAddress);

      const periphery = (await getContract("Periphery")).connect(signer);

      const version = await getVersion(SupportedNetworks.ETH_MAINNET);
      const adapterAddress = ACTIVE_SERIES.ADAPTER_ADDRESS;
      const adapterAbi = ["function getStakeAndTarget() public view returns (address, address, uint256)"];
      const tokenAbi = await findAbi("Token", version);
      const adapter = new ethers.Contract(adapterAddress, adapterAbi, signer);

      const [, stakeAddress] = await adapter.getStakeAndTarget();

      await mintTokens(provider, stakeAddress, userAddress, ethers.utils.parseEther("1"));
      const stake = new ethers.Contract(stakeAddress, tokenAbi, signer);
      await stake.approve(periphery.address, ethers.constants.MaxUint256).then((tx) => tx.wait());

      const maturity = dayjs().utc().add(3, "month").startOf("month").unix();
      await periphery["sponsorSeries(address,uint256,bool)"](adapterAddress, maturity, true).then((tx) =>
        tx.wait()
      );

      await stopImpersonation(userAddress);

      return { adapterAddress, maturity };
    },

    async deployRLV(adapterAddress) {
      const provider = getTestnetProvider();

      // Fund the sense admin with enough tokens to be able to pay gas fees.
      await startImpersonation(ETH_WHALE);
      const whale = provider.getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "10");
      await stopImpersonation(ETH_WHALE);

      await startImpersonation(SENSE_ADMIN);
      const signer = provider.getSigner(SENSE_ADMIN);

      const version = await getVersion(SupportedNetworks.ETH_MAINNET);

      const rlvFactory = (await getContract("AutoRollerFactory")).connect(signer);
      await rlvFactory
        .create(adapterAddress, signer._address, ethers.BigNumber.from(10))
        .then((tx) => tx.wait());
      const evts = await rlvFactory.queryFilter(rlvFactory.filters.RollerCreated(adapterAddress, null));
      const rlvAddress = await evts[evts.length - 1].args.autoRoller;
      const rlvAbi = await findAbi("AutoRoller", version);
      const rlv = new ethers.Contract(rlvAddress, rlvAbi, signer);
      const cooldown = await rlv.cooldown();

      await stopImpersonation(SENSE_ADMIN);

      return {
        rlv: {
          id: rlvAddress,
          cooldown: cooldown.toString(),
          lastSettle: "0",
          isOnCooldown: true,
          targetDurationMonths: 10,
        },
      };
    },

    async roll({ rlvAddress, userAddress = SENSE_ADMIN }) {
      await startImpersonation(userAddress);
      const provider = getTestnetProvider();
      const signer = provider.getSigner(userAddress);
      const version = await getVersion(SupportedNetworks.ETH_MAINNET);

      const [rlvAbi, adapterAbi, tokenAbi, spaceAbi] = await Promise.all([
        findAbi("AutoRoller", version),
        findAbi("BaseAdapter", version),
        findAbi("Token", version),
        findAbi("Space", version),
      ]);

      const rlvContract = new ethers.Contract(rlvAddress, rlvAbi, signer);
      const [adapterAddress, targetAddress] = await Promise.all([rlvContract.adapter(), rlvContract.asset()]);
      const adapterContract = new ethers.Contract(adapterAddress, adapterAbi, signer);
      const [adapterParams, underlying] = await Promise.all([
        adapterContract.adapterParams(),
        adapterContract.underlying(),
      ]);

      const targetContract = new ethers.Contract(targetAddress, tokenAbi, signer);
      const stakeContract = new ethers.Contract(adapterParams.stake, tokenAbi, signer);

      await Promise.all([
        mintTokens(provider, targetAddress, userAddress, ethers.utils.parseEther("0.1")),
        mintTokens(provider, adapterParams.stake, userAddress, ethers.utils.parseEther("1")),
      ]);

      await Promise.all([
        targetContract.approve(rlvAddress, ethers.constants.MaxUint256).then((tx) => tx.wait()),
        stakeContract.approve(rlvAddress, ethers.constants.MaxUint256).then((tx) => tx.wait()),
      ]);

      await rlvContract.roll().then((tx) => tx.wait());
      const rolledEvts = await rlvContract.queryFilter(
        rlvContract.filters.Rolled(null, null, null, null),
        -10,
        "latest"
      );
      const { nextMaturity, space: spaceAddress } = rolledEvts[rolledEvts.length - 1].args;

      const spaceContract = new ethers.Contract(spaceAddress, spaceAbi, signer);
      const divider = (await getContract("Divider")).connect(signer);

      const series = await divider.series(adapterAddress, nextMaturity);
      const poolId = await spaceContract.getPoolId();
      await stopImpersonation(userAddress);

      return {
        pool: {
          poolId: poolId.toString(),
          address: spaceAddress,
          series: {
            id: `${adapterAddress}-${nextMaturity}`,
            yt: series.yt,
            pt: series.pt,
            maturity: nextMaturity.toString(),
            adapter: adapterAddress,
            target: targetAddress,
            underlying,
          },
        },
      };
    },

    async mintRLVShares({ rlvAddress, recipient, amount }) {
      const provider = getTestnetProvider();
      await startImpersonation(ETH_WHALE);
      const whale = provider.getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "10");
      await stopImpersonation(ETH_WHALE);
      await startImpersonation(SENSE_ADMIN);
      const signer = provider.getSigner(SENSE_ADMIN);
      const version = await getVersion(SupportedNetworks.ETH_MAINNET);

      const rlvAbi = await findAbi("AutoRoller", version);
      const rlvContract = new ethers.Contract(rlvAddress, rlvAbi, signer);

      const targetAddress = await rlvContract.asset();
      const amount = ethers.utils.parseEther("0.1");
      await mintTokens(provider, targetAddress, SENSE_ADMIN, amount);
      await rlvContract.deposit(amount, recipient).then((tx) => tx.wait());

      await stopImpersonation(SENSE_ADMIN);

      return null;
    },

    async mintTokens({ tokenAddress, recipient, amount, decimals = BASE_PRECISION }) {
      if (tokenAddress === ETH_ADDR) {
        await startImpersonation(ETH_WHALE);
        const whale = getTestnetProvider().getSigner(ETH_WHALE);
        await sendETH(whale, recipient, amount);
        await stopImpersonation(ETH_WHALE);

        return null;
      }

      const provider = getTestnetProvider();
      const amt = bnToEthers(new BigNumber(amount), decimals);
      const whaleAddress = WHALE_BY_TOKEN[tokenAddress];
      if (whaleAddress) {
        await startImpersonation(whaleAddress);

        const signer = provider.getSigner(whaleAddress);
        const version = await getVersion(SupportedNetworks.ETH_MAINNET);
        const tokenAbi = await findAbi("Token", version);
        const tokenContract = new ethers.Contract(tokenAddress, tokenAbi, signer);
        await tokenContract.transfer(recipient, amt).then((tx) => tx.wait());

        await stopImpersonation(whaleAddress);
      } else {
        await mintTokens(provider, tokenAddress, recipient, amt);
      }
      return null;
    },

    async burnTokens({ tokenAddress, owner, amount, decimals = BASE_PRECISION }) {
      const provider = getTestnetProvider();
      await startImpersonation(owner);
      const signer = provider.getSigner(owner);

      const version = await getVersion(SupportedNetworks.ETH_MAINNET);
      const tokenAbi = await findAbi("Token", version);
      const tokenContract = new ethers.Contract(tokenAddress, tokenAbi, signer);
      const amt = bnToEthers(new BigNumber(amount), decimals);
      // Since not all tokens are ERC-20 compliant, send it away instead of burning.
      await tokenContract.transfer(ETH_WHALE, amt).then((tx) => tx.wait());

      await stopImpersonation(owner);
      return null;
    },

    async deployPeripheryV2() {
      const provider = getTestnetProvider();
      await startImpersonation(ETH_WHALE);
      const whale = provider.getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "100");
      await stopImpersonation(ETH_WHALE);

      await startImpersonation(SENSE_ADMIN);
      const signer = provider.getSigner(SENSE_ADMIN);

      const divider = (await getContract("Divider")).connect(signer);

      const peripheryAddr = await divider.periphery();
      const periphery = (await getContractByAddressAndAbi(peripheryAddr, "Periphery", false)).connect(signer);

      // NOTE: to update these periphery artifacts, run 'forge build' in sense-v1 pkg/core/ and copy data from the files in out/
      const abi = await fs.readFile(`${__dirname}/../fixtures/contracts/PeripheryV2.abi`);
      const initcode = await fs.readFile(`${__dirname}/../fixtures/contracts/PeripheryV2.bin`);

      const peripheryV2Factory = new ethers.ContractFactory(JSON.parse(abi), initcode.toString(), signer);
      const peripheryV2 = await peripheryV2Factory.deploy(
        divider.address,
        await findAddress("SpaceFactory", SupportedNetworks.ETH_LOCALHOST),
        await periphery.balancerVault(),
        PERMIT2,
        ZERO_EX_EXCHANGE_PROXY
      );

      await peripheryV2.deployed();

      const adaptersOnboarded = [
        ...new Set(
          (await periphery.queryFilter(periphery.filters.AdapterOnboarded(null))).map((e) => e.args.adapter)
        ),
      ];
      const factoriesOnboarded = [
        ...new Set(
          (await periphery.queryFilter(periphery.filters.FactoryChanged(null))).map((e) => e.args.factory)
        ),
      ];

      for (let adapter of adaptersOnboarded) {
        await peripheryV2.onboardAdapter(adapter, false).then((t) => t.wait());
        await peripheryV2.verifyAdapter(adapter).then((t) => t.wait());
      }
      for (let factory of factoriesOnboarded) {
        await peripheryV2.setFactory(factory, true).then((t) => t.wait());
      }

      await divider.setPeriphery(peripheryV2.address).then((t) => t.wait());

      await stopImpersonation(SENSE_ADMIN);

      return { address: peripheryV2.address, abi: JSON.parse(abi) };
    },

    async deployRollerPeripheryV2() {
      await startImpersonation(ETH_WHALE);
      const whale = getTestnetProvider().getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "100");
      await stopImpersonation(ETH_WHALE);

      await startImpersonation(SENSE_ADMIN);
      const provider = getTestnetProvider();
      const signer = provider.getSigner(SENSE_ADMIN);

      const abi = await fs.readFile(`${__dirname}/../fixtures/contracts/RollerPeripheryV2.abi`);
      const initcode = await fs.readFile(`${__dirname}/../fixtures/contracts/RollerPeripheryV2.bin`);

      const rollerPeripheryV2Factory = new ethers.ContractFactory(
        JSON.parse(abi),
        initcode.toString(),
        signer
      );
      const rollerPeripheryV2 = await rollerPeripheryV2Factory.deploy(PERMIT2, ZERO_EX_EXCHANGE_PROXY);

      await rollerPeripheryV2.deployed();

      const rlvFactory = (await getContract("AutoRollerFactory")).connect(signer);
      await rlvFactory.setRollerPeriphery(rollerPeripheryV2.address).then((t) => t.wait());
      await rollerPeripheryV2.setIsTrusted(rlvFactory.address, true).then((t) => t.wait());

      await stopImpersonation(SENSE_ADMIN);

      return { address: rollerPeripheryV2.address, abi: JSON.parse(abi) };
    },

    async setupRPApprovals({ rollerPeriphery, pool }) {
      await startImpersonation(SENSE_ADMIN);
      const provider = getTestnetProvider();
      const signer = provider.getSigner(SENSE_ADMIN);
      const rollerPeripheryV2 = new ethers.Contract(rollerPeriphery.address, rollerPeriphery.abi, signer);
      await rollerPeripheryV2.approve(pool.series.target, pool.rlv.id).then((t) => t.wait());

      const version = await getVersion(SupportedNetworks.ETH_LOCALHOST);
      const abi = await findAbi("Token", version);

      const underlyingContract = new ethers.Contract(pool.series.underlying, abi, signer);
      const uAllowance = await underlyingContract.allowance(
        rollerPeripheryV2.address,
        pool.rlv.pool.series.adapter
      );
      if (uAllowance.isZero()) {
        await rollerPeripheryV2
          .approve(pool.series.underlying, pool.rlv.pool.series.adapter)
          .then((t) => t.wait());
      }

      const targetContract = new ethers.Contract(pool.series.target, abi, signer);
      const tAllowance = await targetContract.allowance(
        rollerPeripheryV2.address,
        pool.rlv.pool.series.adapter
      );
      if (tAllowance.isZero()) {
        await rollerPeripheryV2
          .approve(pool.series.target, pool.rlv.pool.series.adapter)
          .then((t) => t.wait());
      }
      await stopImpersonation(SENSE_ADMIN);

      return null;
    },

    async setRLVParam({ rlv, param, address }) {
      await startImpersonation(SENSE_ADMIN);
      const provider = getTestnetProvider();
      const signer = provider.getSigner(SENSE_ADMIN);

      const version = await getVersion(SupportedNetworks.ETH_MAINNET);
      const rlvAbi = await findAbi("AutoRoller", version);

      const rlvContract = new ethers.Contract(rlv.id, rlvAbi, signer);

      await rlvContract["setParam(bytes32,address)"](ethers.utils.formatBytes32String(param), address).then(
        (t) => t.wait()
      );
      await stopImpersonation(SENSE_ADMIN);

      return null;
    },
  });

  config.env.TEST_MNEMONIC = process.env.TEST_MNEMONIC;
  config.env.ALCHEMY_KEY = process.env.ALCHEMY_KEY;
  return config;
};

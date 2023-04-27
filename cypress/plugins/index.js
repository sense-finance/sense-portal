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

import { findAddress, findAbi, getContract } from "@/lib/contracts";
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

      const periphery = await getContract("Periphery");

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
      await periphery
        .connect(signer)
        .sponsorSeries(adapterAddress, maturity, true)
        .then((tx) => tx.wait());

      await stopImpersonation(userAddress);

      return { adapterAddress, maturity };
    },

    async deployRLV(adapterAddress) {
      const provider = getTestnetProvider();

      // Fund the sense admin with enough tokens to be able to pay gas fees.
      await startImpersonation(ETH_WHALE);
      const whale = provider.getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "1");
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
      await startImpersonation(SENSE_ADMIN);
      const provider = getTestnetProvider();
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
      await startImpersonation(ETH_WHALE);
      const whale = getTestnetProvider().getSigner(ETH_WHALE);
      await sendETH(whale, SENSE_ADMIN, "100");
      await stopImpersonation(ETH_WHALE);

      await startImpersonation(SENSE_ADMIN);
      const provider = getTestnetProvider();
      const signer = provider.getSigner(SENSE_ADMIN);

      const divider = (await getContract("Divider")).connect(signer);

      const prevPeriphery = (await getContract("Periphery")).connect(signer);

      // NOTE: to update these periphery artifacts, run 'forge build' in sense-v1 pkg/core/ and copy data from the files in out/
      const abi = await fs.readFile(`${__dirname}/../fixtures/contracts/PeripheryV2.abi`);
      const initcode = await fs.readFile(`${__dirname}/../fixtures/contracts/PeripheryV2.bin`);

      const peripheryV2Factory = new ethers.ContractFactory(JSON.parse(abi), initcode.toString(), signer);
      const peripheryV2 = await peripheryV2Factory.deploy(
        divider.address,
        await findAddress("SpaceFactory", SupportedNetworks.ETH_LOCALHOST),
        await prevPeriphery.balancerVault(),
        PERMIT2,
        ZERO_EX_EXCHANGE_PROXY
      );

      await peripheryV2.deployed();

      const adaptersOnboarded = [
        ...new Set(
          (await prevPeriphery.queryFilter(prevPeriphery.filters.AdapterOnboarded(null))).map(
            (e) => e.args.adapter
          )
        ),
      ];
      const factoriesOnboarded = [
        ...new Set(
          (await prevPeriphery.queryFilter(prevPeriphery.filters.FactoryChanged(null))).map(
            (e) => e.args.factory
          )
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

      await provider.send("hardhat_setCode", [
        "0x44A6999Ec971cfCA458AFf25A808F272f6d492A2",
        "0x6080604052600436106100bc5760003560e01c80636ae4b4f7116100745780639f1ec78b1161004e5780639f1ec78b146101ad578063ce5494bb146101c2578063f028e9be146101ef576100bc565b80636ae4b4f71461015857806387c964191461017a5780638aa6539b1461019a576100bc565b8063415565b0116100a5578063415565b01461010e5780634d54cdb61461012157806356ce180a14610136576100bc565b8063031b905c146100c1578063287b071b146100ec575b600080fd5b3480156100cd57600080fd5b506100d6610204565b6040516100e39190612fe7565b60405180910390f35b3480156100f857600080fd5b50610101610228565b6040516100e39190612c14565b6100d661011c3660046129e2565b610355565b34801561012d57600080fd5b5061010161043c565b34801561014257600080fd5b506101566101513660046128f7565b610465565b005b34801561016457600080fd5b5061016d61059c565b6040516100e39190612e77565b34801561018657600080fd5b506101566101953660046128f7565b6105d5565b6100d66101a8366004612a56565b610701565b3480156101b957600080fd5b50610101610727565b3480156101ce57600080fd5b506101e26101dd3660046128f7565b610750565b6040516100e39190612dd2565b3480156101fb57600080fd5b50610101610a44565b7f000000000000000000000000000000000000000000000000000000000000000081565b6000803073ffffffffffffffffffffffffffffffffffffffff16638da5cb5b6040518163ffffffff1660e01b815260040160206040518083038186803b15801561027157600080fd5b505afa158015610285573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906102a99190612913565b90503373ffffffffffffffffffffffffffffffffffffffff8216146102da576102da6102d53383610a6a565b610b26565b506040516102e790612736565b604051809103906000f080158015610303573d6000803e3d6000fd5b5090508061030f610b2e565b80547fffffffffffffffffffffffff00000000000000000000000000000000000000001673ffffffffffffffffffffffffffffffffffffffff9290921691909117905590565b60006103956040518060400160405280600e81526020017f7472616e73666f726d4552433230000000000000000000000000000000000000815250610b3b565b6104326040518061010001604052803373ffffffffffffffffffffffffffffffffffffffff1681526020018873ffffffffffffffffffffffffffffffffffffffff1681526020018773ffffffffffffffffffffffffffffffffffffffff1681526020018681526020018581526020018481526020016000151581526020013373ffffffffffffffffffffffffffffffffffffffff16815250610bcd565b9695505050505050565b6000610446610b2e565b6001015473ffffffffffffffffffffffffffffffffffffffff16905090565b60003073ffffffffffffffffffffffffffffffffffffffff16638da5cb5b6040518163ffffffff1660e01b815260040160206040518083038186803b1580156104ad57600080fd5b505afa1580156104c1573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906104e59190612913565b90503373ffffffffffffffffffffffffffffffffffffffff821614610511576105116102d53383610a6a565b508061051b610b2e565b60020180547fffffffffffffffffffffffff00000000000000000000000000000000000000001673ffffffffffffffffffffffffffffffffffffffff929092169190911790556040517ff5550c5eea19b48ac6eb5f03abdc4f59c0a60697abb3d973cd68669703b5c8b990610591908390612c14565b60405180910390a150565b6040518060400160405280600e81526020017f5472616e73666f726d455243323000000000000000000000000000000000000081525081565b60003073ffffffffffffffffffffffffffffffffffffffff16638da5cb5b6040518163ffffffff1660e01b815260040160206040518083038186803b15801561061d57600080fd5b505afa158015610631573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906106559190612913565b90503373ffffffffffffffffffffffffffffffffffffffff821614610681576106816102d53383610a6a565b508061068b610b2e565b60010180547fffffffffffffffffffffffff00000000000000000000000000000000000000001673ffffffffffffffffffffffffffffffffffffffff929092169190911790556040517ffd45604abad79c16e23348a137ed8292661be1b8eba6e4806ebed6833b1c046a90610591908390612c14565b6000333014610716576107166102d533610fba565b61071f82610bcd565b90505b919050565b6000610731610b2e565b6002015473ffffffffffffffffffffffffffffffffffffffff16905090565b600061077b7f4d54cdb600000000000000000000000000000000000000000000000000000000611072565b6107a47f287b071b00000000000000000000000000000000000000000000000000000000611072565b6107cd7ff028e9be00000000000000000000000000000000000000000000000000000000611072565b6107f67f87c9641900000000000000000000000000000000000000000000000000000000611072565b61081f7f56ce180a00000000000000000000000000000000000000000000000000000000611072565b6108487f9f1ec78b00000000000000000000000000000000000000000000000000000000611072565b6108717f415565b000000000000000000000000000000000000000000000000000000000611072565b61089a7f8aa6539b00000000000000000000000000000000000000000000000000000000611072565b600073ffffffffffffffffffffffffffffffffffffffff163073ffffffffffffffffffffffffffffffffffffffff1663f028e9be6040518163ffffffff1660e01b815260040160206040518083038186803b1580156108f857600080fd5b505afa15801561090c573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906109309190612913565b73ffffffffffffffffffffffffffffffffffffffff1614156109ce573073ffffffffffffffffffffffffffffffffffffffff1663287b071b6040518163ffffffff1660e01b8152600401602060405180830381600087803b15801561099457600080fd5b505af11580156109a8573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906109cc9190612913565b505b816109d7610b2e565b60010180547fffffffffffffffffffffffff00000000000000000000000000000000000000001673ffffffffffffffffffffffffffffffffffffffff92909216919091179055507f2c64c5ef00000000000000000000000000000000000000000000000000000000919050565b6000610a4e610b2e565b5473ffffffffffffffffffffffffffffffffffffffff16905090565b60607f1de45ad18e8a4484220a3ca14f4d977641addbaba5a344b1384dc2aa78a2e34d8383604051602401610aa0929190612d06565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190526020810180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167fffffffff000000000000000000000000000000000000000000000000000000009093169290921790915290505b92915050565b805160208201fd5b600080610b206004611105565b610bca81604051602401610b4f9190612e77565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190526020810180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167f41304fac00000000000000000000000000000000000000000000000000000000179052611120565b50565b60008160c00151158015610c0457507fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff8260600151145b15610c3e57610c168260200151611141565b15610c2657346060830152610c3e565b610c3882602001518360000151611173565b60608301525b610c7c6040518060400160405280601881526020017f5f7472616e73666f726d45524332305072697661746520310000000000000000815250610b3b565b610c84612743565b610c8c610a44565b73ffffffffffffffffffffffffffffffffffffffff168152610cac61043c565b73ffffffffffffffffffffffffffffffffffffffff166020820152604083015160e0840151610cdb91906112ac565b816040018181525050610d226040518060400160405280601881526020017f5f7472616e73666f726d45524332305072697661746520320000000000000000815250610b3b565b610d3083826000015161137c565b610d6e6040518060400160405280601881526020017f5f7472616e73666f726d45524332305072697661746520330000000000000000815250610b3b565b60005b8360a0015151811015610db557610dad82600001518560a001518381518110610d9657fe5b602002602001015184602001518760e00151611509565b600101610d71565b50610dcd836040015182600001518560e0015161172b565b9150610e0d6040518060400160405280601881526020017f5f7472616e73666f726d45524332305072697661746520340000000000000000815250610b3b565b610e1f83604001518460e001516112ac565b606082015260408051808201909152601881527f5f7472616e73666f726d455243323050726976617465203400000000000000006020820152610e6190610b3b565b806040015181606001511015610e8c57610e8c6102d5846040015183606001518460400151036119e5565b610eca6040518060400160405280601881526020017f5f7472616e73666f726d45524332305072697661746520350000000000000000815250610b3b565b610eee82610ee983604001518460600151611a1b90919063ffffffff16565b611a3a565b91508260800151821015610f1257610f126102d58460400151848660800151611a50565b610f506040518060400160405280601881526020017f5f7472616e73666f726d45524332305072697661746520360000000000000000815250610b3b565b826000015173ffffffffffffffffffffffffffffffffffffffff167f0f6672f78a59ba8e5e5b5d38df3ebc67f3c792e2c9259b8d97d7f00dd78ba1b384602001518560400151866060015186604051610fac9493929190612d2d565b60405180910390a250919050565b60607ff0ec779b0bcda6d84abf99ee2c67647d1100ebbb553a9c2d1c2ba1579592832c82604051602401610fee9190612c14565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190526020810180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167fffffffff00000000000000000000000000000000000000000000000000000000909316929092179091529050919050565b6040517f6eb224cb0000000000000000000000000000000000000000000000000000000081523090636eb224cb906110d09084907f000000000000000000000000000000000000000000000000000000000000000090600401612dff565b600060405180830381600087803b1580156110ea57600080fd5b505af11580156110fe573d6000803e3d6000fd5b5050505050565b6000608082600b81111561111557fe5b600101901b92915050565b80516a636f6e736f6c652e6c6f67602083016000808483855afa5050505050565b73ffffffffffffffffffffffffffffffffffffffff811673eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee14919050565b60006112a58373ffffffffffffffffffffffffffffffffffffffff1663dd62ed3e84306040518363ffffffff1660e01b81526004016111b3929190612d06565b60206040518083038186803b1580156111cb57600080fd5b505afa1580156111df573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906112039190612b33565b6040517f70a0823100000000000000000000000000000000000000000000000000000000815273ffffffffffffffffffffffffffffffffffffffff8616906370a0823190611255908790600401612c14565b60206040518083038186803b15801561126d57600080fd5b505afa158015611281573d6000803e3d6000fd5b505050506040513d601f19601f82011682018060405250810190610ee99190612b33565b9392505050565b60006112b783611141565b156112da575073ffffffffffffffffffffffffffffffffffffffff811631610b20565b6040517f70a0823100000000000000000000000000000000000000000000000000000000815273ffffffffffffffffffffffffffffffffffffffff8416906370a082319061132c908590600401612c14565b60206040518083038186803b15801561134457600080fd5b505afa158015611358573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906112a59190612b33565b6113898260200151611141565b80156113985750816060015134105b156113ec576113db6040518060400160405280600681526020017f6973206574680000000000000000000000000000000000000000000000000000815250610b3b565b6113ec6102d5348460600151611b0e565b61140d604051806060016040528060248152602001613de460249139610b3b565b34156114575760405173ffffffffffffffffffffffffffffffffffffffff8216903480156108fc02916000818181858888f19350505050158015611455573d6000803e3d6000fd5b505b611478604051806060016040528060248152602001613dc060249139610b3b565b6114858260200151611141565b611505578160c00151156114cc576114b4604051806060016040528060268152602001613d9a60269139610b3b565b6114c78260200151828460600151611b44565b611505565b6114ed604051806060016040528060268152602001613e0860269139610b3b565b61150582602001518360000151838560600151611c1e565b5050565b6000611519838560000151611fbf565b905060608573ffffffffffffffffffffffffffffffffffffffff1663b68df16d8363832b24bb60e01b60405180606001604052803373ffffffffffffffffffffffffffffffffffffffff1681526020018873ffffffffffffffffffffffffffffffffffffffff1681526020018a6020015181525060405160240161159d9190612f9e565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529181526020820180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167fffffffff000000000000000000000000000000000000000000000000000000009485161790525160e085901b909216825261162e9291600401612c35565b600060405180830381600087803b15801561164857600080fd5b505af115801561165c573d6000803e3d6000fd5b505050506040513d6000823e601f3d9081017fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe01682016040526116a2919081019061296f565b90508051602014158061170c575080517f13c9929e00000000000000000000000000000000000000000000000000000000906116e7908301602090810190840161292f565b7fffffffff000000000000000000000000000000000000000000000000000000001614155b15611723576117236102d58387602001518461202e565b505050505050565b600061173784846112ac565b905061174284611141565b15611815576040517f54132d7800000000000000000000000000000000000000000000000000000000815273ffffffffffffffffffffffffffffffffffffffff8416906354132d789061179b9085908590600401612cab565b600060405180830381600087803b1580156117b557600080fd5b505af11580156117c9573d6000803e3d6000fd5b505050506040513d6000823e601f3d9081017fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe016820160405261180f919081019061296f565b506112a5565b60608373ffffffffffffffffffffffffffffffffffffffff166354132d788663a9059cbb60e01b868660405160240161184f929190612ce0565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529181526020820180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167fffffffff000000000000000000000000000000000000000000000000000000009485161790525160e085901b90921682526118e39291600090600401612c6c565b600060405180830381600087803b1580156118fd57600080fd5b505af1158015611911573d6000803e3d6000fd5b505050506040513d6000823e601f3d9081017fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe0168201604052611957919081019061296f565b90508051600014156119ab57843b806119a5576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161199c90612ee4565b60405180910390fd5b506119dd565b60208151106119d45760006119c1826000612066565b9050806001146119a5576119a582610b26565b6119dd81610b26565b509392505050565b60607f3ea25a3cae94e681748e39876b75ce362a9159c4618787bc1250e3d9f9c439108383604051602401610aa0929190612ce0565b600082821115611a3457611a346102d560028585612072565b50900390565b6000818310611a4957816112a5565b5090919050565b60607f990174d2378c7614a3e4722867cea0a803c0cc16ef92c4f5466ed5bc1d3496da848484604051602401611a8893929190612da4565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190526020810180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167fffffffff000000000000000000000000000000000000000000000000000000009093169290921790915290509392505050565b60607f96660ab143a5c6a946233c268494b1026bfca53373c9715e0fe96b3c59c850448383604051602401610aa0929190612ff0565b73ffffffffffffffffffffffffffffffffffffffff8316301415611b94576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161199c90612f41565b6040517fa9059cbb00000000000000000000000000000000000000000000000000000000815273ffffffffffffffffffffffffffffffffffffffff83166004820152816024820152602081604483600073ffffffffffffffffffffffffffffffffffffffff89165af13d6001835114602082101516811517821691508161172357806000843e8083fd5b611c5c6040518060400160405280601a81526020017f5f7472616e736665724552433230546f6b656e7346726f6d2031000000000000815250610b3b565b73ffffffffffffffffffffffffffffffffffffffff8416301415611cac576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161199c90612f41565b611cea6040518060400160405280601a81526020017f5f7472616e736665724552433230546f6b656e7346726f6d2032000000000000815250610b3b565b611d296040518060400160405280600581526020017f6f776e657200000000000000000000000000000000000000000000000000000081525084612091565b611d686040518060400160405280600281526020017f746f00000000000000000000000000000000000000000000000000000000000081525083612091565b611da76040518060400160405280600681526020017f616d6f756e74000000000000000000000000000000000000000000000000000081525082612122565b604080518082018252600581527f746f6b656e000000000000000000000000000000000000000000000000000000602082015290517f70a08231000000000000000000000000000000000000000000000000000000008152611e85919073ffffffffffffffffffffffffffffffffffffffff8716906370a0823190611e30908890600401612c14565b60206040518083038186803b158015611e4857600080fd5b505afa158015611e5c573d6000803e3d6000fd5b505050506040513d601f19601f82011682018060405250810190611e809190612b33565b612122565b604080518082018252600581527f746f6b656e000000000000000000000000000000000000000000000000000000602082015290517fdd62ed3e000000000000000000000000000000000000000000000000000000008152611f10919073ffffffffffffffffffffffffffffffffffffffff87169063dd62ed3e90611e309088908890600401612d06565b6040517f23b872dd00000000000000000000000000000000000000000000000000000000815273ffffffffffffffffffffffffffffffffffffffff8416600482015273ffffffffffffffffffffffffffffffffffffffff83166024820152816044820152602081606483600073ffffffffffffffffffffffffffffffffffffffff8a165af13d60018351146020821015168115178216915081611fb657806000843e8083fd5b50505050505050565b60006060611fcc836121b3565b9050805160d50160f81b609460f81b8583604051602001611ff09493929190612b95565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190528051602090910120949350505050565b60607ff21e5cb42b911ca6b3898f8618760aa7d84fe5d43a7a5ad89aa791c66cafe413848484604051602401611a8893929190612d63565b60006112a583836126ed565b606063e946c1bb60e01b848484604051602401611a8893929190612e47565b61150582826040516024016120a7929190612e8a565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190526020810180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167f319af33300000000000000000000000000000000000000000000000000000000179052611120565b6115058282604051602401612138929190612ec2565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190526020810180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167f9710a9d000000000000000000000000000000000000000000000000000000000179052611120565b606063ffffffff82166122255760408051600180825281830190925290602082018180368337019050509050608060f81b816000815181106121f157fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a905350610722565b60808263ffffffff16101561226457604080516001808252818301909252906020820181803683370190505090508160f81b816000815181106121f157fe5b60ff8263ffffffff16116122e35760408051600280825281830190925290602082018180368337019050509050608160f81b816000815181106122a357fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a9053508160f81b816001815181106121f157fe5b61ffff8263ffffffff16116123c95760408051600380825281830190925290602082018180368337019050509050608260f81b8160008151811061232357fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a90535080517fff0000000000000000000000000000000000000000000000000000000000000060f084901b16908290600190811061238957fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a9053508160f81b816002815181106121f157fe5b62ffffff8263ffffffff16116125165760408051600480825281830190925290602082018180368337019050509050608360f81b8160008151811061240a57fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a90535080517fff0000000000000000000000000000000000000000000000000000000000000060e884901b16908290600190811061247057fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a90535080517fff0000000000000000000000000000000000000000000000000000000000000060f084901b1690829060029081106124d657fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a9053508160f81b816003815181106121f157fe5b60408051600580825281830190925290602082018180368337019050509050608460f81b8160008151811061254757fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a90535080517fff0000000000000000000000000000000000000000000000000000000000000060e084901b1690829060019081106125ad57fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a90535080517fff0000000000000000000000000000000000000000000000000000000000000060e884901b16908290600290811061261357fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a90535080517fff0000000000000000000000000000000000000000000000000000000000000060f084901b16908290600390811061267957fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a9053508160f81b816004815181106126b957fe5b60200101907effffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1916908160001a905350919050565b6000816020018351101561270e5761270e6102d56005855185602001612717565b50016020015190565b6060632800659560e01b848484604051602401611a8893929190612e69565b610ce0806130ba83390190565b6040518060800160405280600073ffffffffffffffffffffffffffffffffffffffff168152602001600073ffffffffffffffffffffffffffffffffffffffff16815260200160008152602001600081525090565b8035610b2081613097565b600082601f8301126127b2578081fd5b813567ffffffffffffffff808211156127c9578283fd5b60206127d88182850201612ffe565b838152935080840185820160005b8581101561287457813588016040807fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe0838d0301121561282557600080fd5b61282e81612ffe565b61283a8c8885016128e3565b815290820135908782111561284e57600080fd5b61285c8c8884860101612890565b818801528552505091830191908301906001016127e6565b50505050505092915050565b80358015158114610b2057600080fd5b600082601f8301126128a0578081fd5b81356128b36128ae82613025565b612ffe565b91508082528360208285010111156128ca57600080fd5b8060208401602084013760009082016020015292915050565b803563ffffffff81168114610b2057600080fd5b600060208284031215612908578081fd5b81356112a581613097565b600060208284031215612924578081fd5b81516112a581613097565b600060208284031215612940578081fd5b81517fffffffff00000000000000000000000000000000000000000000000000000000811681146112a5578182fd5b600060208284031215612980578081fd5b815167ffffffffffffffff811115612996578182fd5b8201601f810184136129a6578182fd5b80516129b46128ae82613025565b8181528560208385010111156129c8578384fd5b6129d9826020830160208601613067565b95945050505050565b600080600080600060a086880312156129f9578081fd5b8535612a0481613097565b94506020860135612a1481613097565b93506040860135925060608601359150608086013567ffffffffffffffff811115612a3d578182fd5b612a49888289016127a2565b9150509295509295909350565b600060208284031215612a67578081fd5b813567ffffffffffffffff80821115612a7e578283fd5b8184019150610100808387031215612a94578384fd5b612a9d81612ffe565b9050612aa98684612797565b8152612ab88660208501612797565b6020820152612aca8660408501612797565b6040820152606083013560608201526080830135608082015260a083013582811115612af4578485fd5b612b00878286016127a2565b60a083015250612b138660c08501612880565b60c0820152612b258660e08501612797565b60e082015295945050505050565b600060208284031215612b44578081fd5b5051919050565b60008151808452612b63816020860160208601613067565b601f017fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe0169290920160200192915050565b60007fff0000000000000000000000000000000000000000000000000000000000000080871683528086166001840152507fffffffffffffffffffffffffffffffffffffffff0000000000000000000000008460601b1660028301528251612c04816016850160208701613067565b9190910160160195945050505050565b73ffffffffffffffffffffffffffffffffffffffff91909116815260200190565b600073ffffffffffffffffffffffffffffffffffffffff8416825260406020830152612c646040830184612b4b565b949350505050565b600073ffffffffffffffffffffffffffffffffffffffff8516825260606020830152612c9b6060830185612b4b565b9050826040830152949350505050565b73ffffffffffffffffffffffffffffffffffffffff929092168252606060208301819052600090830152604082015260800190565b73ffffffffffffffffffffffffffffffffffffffff929092168252602082015260400190565b73ffffffffffffffffffffffffffffffffffffffff92831681529116602082015260400190565b73ffffffffffffffffffffffffffffffffffffffff94851681529290931660208301526040820152606081019190915260800190565b600073ffffffffffffffffffffffffffffffffffffffff8516825260606020830152612d926060830185612b4b565b82810360408401526104328185612b4b565b73ffffffffffffffffffffffffffffffffffffffff9390931683526020830191909152604082015260600190565b7fffffffff0000000000000000000000000000000000000000000000000000000091909116815260200190565b7fffffffff0000000000000000000000000000000000000000000000000000000092909216825273ffffffffffffffffffffffffffffffffffffffff16602082015260400190565b6060810160048510612e5557fe5b938152602081019290925260409091015290565b6060810160088510612e5557fe5b6000602082526112a56020830184612b4b565b600060408252612e9d6040830185612b4b565b905073ffffffffffffffffffffffffffffffffffffffff831660208301529392505050565b600060408252612ed56040830185612b4b565b90508260208301529392505050565b60208082526027908201527f696e76616c696420746f6b656e20616464726573732c20636f6e7461696e732060408201527f6e6f20636f646500000000000000000000000000000000000000000000000000606082015260800190565b60208082526024908201527f466978696e546f6b656e5370656e6465722f43414e4e4f545f494e564f4b455f60408201527f53454c4600000000000000000000000000000000000000000000000000000000606082015260800190565b60006020825273ffffffffffffffffffffffffffffffffffffffff808451166020840152806020850151166040840152506040830151606080840152612c646080840182612b4b565b90815260200190565b918252602082015260400190565b60405181810167ffffffffffffffff8111828210171561301d57600080fd5b604052919050565b600067ffffffffffffffff82111561303b578081fd5b50601f017fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe01660200190565b60005b8381101561308257818101518382015260200161306a565b83811115613091576000848401525b50505050565b73ffffffffffffffffffffffffffffffffffffffff81168114610bca57600080fdfe60a060405234801561001057600080fd5b5033606081901b608052610c9b6100456000398061027952806102a7528061039952806103d552806104035250610c9b6000f3fe6080604052600436106100745760003560e01c8063b68df16d1161004e578063b68df16d146100f8578063bc197c811461010b578063c0ee0b8a14610138578063f23a6e611461015a5761007b565b806301ffc9a71461008057806354132d78146100b65780638da5cb5b146100d65761007b565b3661007b57005b600080fd5b34801561008c57600080fd5b506100a061009b366004610a3a565b61017a565b6040516100ad9190610bf5565b60405180910390f35b6100c96100c4366004610851565b61025f565b6040516100ad9190610c2d565b3480156100e257600080fd5b506100eb610397565b6040516100ad9190610afa565b6100c96101063660046107fe565b6103bb565b34801561011757600080fd5b5061012b6101263660046108ab565b6104e8565b6040516100ad9190610c00565b34801561014457600080fd5b506101586101533660046109e0565b610515565b005b34801561016657600080fd5b5061012b610175366004610966565b61051b565b60007fffffffff0000000000000000000000000000000000000000000000000000000082167f01ffc9a700000000000000000000000000000000000000000000000000000000148061020d57507fffffffff0000000000000000000000000000000000000000000000000000000082167f4e2312e000000000000000000000000000000000000000000000000000000000145b8061025957507fffffffff0000000000000000000000000000000000000000000000000000000082167fc0ee0b8a00000000000000000000000000000000000000000000000000000000145b92915050565b60603373ffffffffffffffffffffffffffffffffffffffff7f000000000000000000000000000000000000000000000000000000000000000016146102d0576102d06102cb337f0000000000000000000000000000000000000000000000000000000000000000610546565b6105e8565b60008573ffffffffffffffffffffffffffffffffffffffff168386866040516102fa929190610aea565b60006040518083038185875af1925050503d8060008114610337576040519150601f19603f3d011682016040523d82523d6000602084013e61033c565b606091505b50925090508061038e5761038e6102cb308888888080601f0160208091040260200160405190810160405280939291908181526020018383808284376000920191909152508a92508991506105f09050565b50949350505050565b7f000000000000000000000000000000000000000000000000000000000000000081565b60603373ffffffffffffffffffffffffffffffffffffffff7f00000000000000000000000000000000000000000000000000000000000000001614610427576104276102cb337f0000000000000000000000000000000000000000000000000000000000000000610546565b60008473ffffffffffffffffffffffffffffffffffffffff168484604051610450929190610aea565b600060405180830381855af49150503d806000811461048b576040519150601f19603f3d011682016040523d82523d6000602084013e610490565b606091505b5092509050806104e0576104e06102cb308787878080601f0160208091040260200160405190810160405280939291908181526020018383808284376000920191909152508992506106b4915050565b509392505050565b7fbc197c810000000000000000000000000000000000000000000000000000000098975050505050505050565b50505050565b7ff23a6e61000000000000000000000000000000000000000000000000000000009695505050505050565b6060631de45ad160e01b8383604051602401610563929190610b1b565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190526020810180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167fffffffff0000000000000000000000000000000000000000000000000000000090931692909217909152905092915050565b805160208201fd5b60607f86945816f737646db7f2d6df01602a2212e8c75829f6940913724c13a83a8178868686868660405160240161062c959493929190610b98565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190526020810180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167fffffffff0000000000000000000000000000000000000000000000000000000090931692909217909152905095945050505050565b60607f61e5a7320b4cf56a2980a427f39e3071c967bf2f77fffcaae20e4467e160afcc858585856040516024016106ee9493929190610b42565b604080517fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe08184030181529190526020810180517bffffffffffffffffffffffffffffffffffffffffffffffffffffffff167fffffffff00000000000000000000000000000000000000000000000000000000909316929092179091529050949350505050565b60008083601f840112610786578182fd5b50813567ffffffffffffffff81111561079d578182fd5b60208301915083602080830285010111156107b757600080fd5b9250929050565b60008083601f8401126107cf578182fd5b50813567ffffffffffffffff8111156107e6578182fd5b6020830191508360208285010111156107b757600080fd5b600080600060408486031215610812578283fd5b833561081d81610c40565b9250602084013567ffffffffffffffff811115610838578283fd5b610844868287016107be565b9497909650939450505050565b60008060008060608587031215610866578081fd5b843561087181610c40565b9350602085013567ffffffffffffffff81111561088c578182fd5b610898878288016107be565b9598909750949560400135949350505050565b60008060008060008060008060a0898b0312156108c6578384fd5b88356108d181610c40565b975060208901356108e181610c40565b9650604089013567ffffffffffffffff808211156108fd578586fd5b6109098c838d01610775565b909850965060608b0135915080821115610921578586fd5b61092d8c838d01610775565b909650945060808b0135915080821115610945578384fd5b506109528b828c016107be565b999c989b5096995094979396929594505050565b60008060008060008060a0878903121561097e578182fd5b863561098981610c40565b9550602087013561099981610c40565b94506040870135935060608701359250608087013567ffffffffffffffff8111156109c2578283fd5b6109ce89828a016107be565b979a9699509497509295939492505050565b600080600080606085870312156109f5578384fd5b8435610a0081610c40565b935060208501359250604085013567ffffffffffffffff811115610a22578283fd5b610a2e878288016107be565b95989497509550505050565b600060208284031215610a4b578081fd5b81357fffffffff0000000000000000000000000000000000000000000000000000000081168114610a7a578182fd5b9392505050565b60008151808452815b81811015610aa657602081850181015186830182015201610a8a565b81811115610ab75782602083870101525b50601f017fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe0169290920160200192915050565b6000828483379101908152919050565b73ffffffffffffffffffffffffffffffffffffffff91909116815260200190565b73ffffffffffffffffffffffffffffffffffffffff92831681529116602082015260400190565b600073ffffffffffffffffffffffffffffffffffffffff808716835280861660208401525060806040830152610b7b6080830185610a81565b8281036060840152610b8d8185610a81565b979650505050505050565b600073ffffffffffffffffffffffffffffffffffffffff808816835280871660208401525060a06040830152610bd160a0830186610a81565b8460608401528281036080840152610be98185610a81565b98975050505050505050565b901515815260200190565b7fffffffff0000000000000000000000000000000000000000000000000000000091909116815260200190565b600060208252610a7a6020830184610a81565b73ffffffffffffffffffffffffffffffffffffffff81168114610c6257600080fd5b5056fea26469706673582212205a3d7fc78d70252332a480d43dff1252f114cab488a7a089deecfacc2f0cc4de64736f6c634300060c00335f7472616e73666572496e707574546f6b656e73416e644174746163686564457468203320315f7472616e73666572496e707574546f6b656e73416e64417474616368656445746820325f7472616e73666572496e707574546f6b656e73416e64417474616368656445746820315f7472616e73666572496e707574546f6b656e73416e64417474616368656445746820332032a26469706673582212202c29092aceb4d4d877630364631487996d3a264f2a2b8989d9471cb17ced8c2164736f6c634300060c0033",
      ]);

      await stopImpersonation(SENSE_ADMIN);

      return { address: peripheryV2.address, abi: JSON.parse(abi) };
    },
  });

  config.env.TEST_MNEMONIC = process.env.TEST_MNEMONIC;
  config.env.ALCHEMY_KEY = process.env.ALCHEMY_KEY;
  return config;
};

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

require("dotenv").config();

import { ethers } from "ethers";

import { findAddress, getContract } from "@/lib/contracts";
import { SupportedNetworks } from "@/lib/constants";

import { getTestnetProvider, startImpersonation, stopImpersonation } from "../common/provider";
import { mintTokens } from "../common/token";
import { SENSE_ADMIN } from "../common/constants";

module.exports = (on, config) => {
  // Utilities
  on("task", {
    findAddress({ name }) {
      return findAddress(name, SupportedNetworks.ETH_LOCALHOST);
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
    async mintTokens({ tokenName, recipient, amount }) {
      const tokenAddress = await findAddress(tokenName, SupportedNetworks.ETH_LOCALHOST);
      await mintTokens(getTestnetProvider(), tokenAddress, recipient, ethers.BigNumber.from(amount));
      return null;
    },
  });

  config.env.TEST_MNEMONIC = process.env.TEST_MNEMONIC;
  return config;
};
